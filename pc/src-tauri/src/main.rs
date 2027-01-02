#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod geometry;
mod github;
mod hover;
mod island;
mod links;
mod login;
mod memory;
mod ranking;

use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::Mutex;
use std::time::Duration;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, State, WebviewWindow, WindowEvent, Wry};
use tauri_plugin_autostart::ManagerExt;

#[derive(Default)]
struct Ui {
    /// Segura o painel aberto sem o mouse: apresentação rápida ou digitação da chave.
    pinned: AtomicBool,
    /// Escondida pelo menu da bandeja.
    hidden: AtomicBool,
    layout: Mutex<geometry::Layout>,
}

/// O item "Mostrar aba" do menu, para ele acompanhar o botão de esconder.
struct ShowItem(CheckMenuItem<Wry>);

fn set_hidden(app: &AppHandle, hidden: bool) {
    app.state::<Ui>().hidden.store(hidden, Relaxed);
    if let Some(item) = app.try_state::<ShowItem>() {
        let _ = item.0.set_checked(!hidden);
    }
}

#[tauri::command]
fn hide_tab(app: AppHandle) {
    set_hidden(&app, true);
}

#[tauri::command]
fn set_pinned(pinned: bool, ui: State<Ui>) {
    ui.pinned.store(pinned, Relaxed);
}

#[tauri::command]
fn set_layout(tab: (f64, f64), panel: (f64, f64), ui: State<Ui>) {
    *ui.layout.lock().unwrap() = geometry::Layout { tab, panel };
}

#[tauri::command]
fn open_profile(login: String) {
    if let Some(url) = links::profile(&login) {
        let _ = opener::open(url);
    }
}

#[tauri::command]
fn open_day(login: String, date: String) {
    if let Some(url) = links::day(&login, &date) {
        let _ = opener::open(url);
    }
}

#[tauri::command]
fn open_token_page() {
    let _ = opener::open("https://github.com/settings/personal-access-tokens/new");
}

/// Há um jogo, vídeo ou apresentação em tela cheia?
#[cfg(windows)]
fn fullscreen_app() -> bool {
    use windows_sys::Win32::UI::Shell::*;
    let mut state = 0;
    let ok = unsafe { SHQueryUserNotificationState(&mut state) } == 0;
    ok && matches!(state, QUNS_BUSY | QUNS_RUNNING_D3D_FULL_SCREEN | QUNS_PRESENTATION_MODE)
}
#[cfg(not(windows))]
fn fullscreen_app() -> bool {
    false
}

fn place(win: &WebviewWindow) -> tauri::Result<()> {
    if let Some(monitor) = win.primary_monitor()? {
        let area = monitor.work_area();
        let size = win.outer_size()?;
        let (x, y) = geometry::top_center(area.position.x, area.position.y, area.size.width, size.width);
        if win.outer_position()? != PhysicalPosition::new(x, y) {
            win.set_position(PhysicalPosition::new(x, y))?;
        }
    }
    Ok(())
}

fn cursor_over(win: &WebviewWindow, size: (f64, f64)) -> tauri::Result<bool> {
    let cursor = win.cursor_position()?;
    let origin = win.outer_position()?;
    Ok(geometry::hit(
        (cursor.x, cursor.y),
        (origin.x as f64, origin.y as f64),
        win.outer_size()?.width as f64,
        win.scale_factor()?,
        size,
    ))
}

/// Leituras depois da entrada do mouse em que o navegador é avisado. São duas porque um
/// último movimento dele pode ainda estar na fila na primeira.
const RELEASE_AT: [u32; 2] = [1, 4];

/// Leituras com o painel fechado (uns 3 segundos) até o app devolver memória ao Windows.
const SAVE_AFTER: u32 = 50;

/// A janela tem sempre o tamanho do painel aberto. Fora da parte visível ela deixa
/// o clique passar, então quem percebe o mouse é este laço, e não a página.
fn watch_cursor(app: AppHandle) {
    let Some(win) = app.get_webview_window("main") else { return };
    let ui = app.state::<Ui>();
    let mut island = island::Island::default();
    let mut away = false;
    let mut clickable = None;
    let mut inside = 0u32;
    let mut closed = 0u32;
    for tick in 0u64.. {
        if tick % 16 == 0 {
            let _ = place(&win);
            away = ui.hidden.load(Relaxed) || fullscreen_app();
            // Reenviado sempre: a página pode ter carregado depois do primeiro aviso.
            let _ = win.emit("away", away);
            let _ = win.emit("open", island.open);
        }
        let layout = *ui.layout.lock().unwrap();
        let size = if island.open { layout.panel } else { layout.tab };
        let over = cursor_over(&win, size).unwrap_or(false) && std::env::var_os("COMMITLY_SEM_MOUSE").is_none();
        if island.step(over, ui.pinned.load(Relaxed), away) {
            let _ = win.emit("open", island.open);
        }
        // Abrindo, a memória volta junto com a animação. Fechando, espera a animação acabar.
        if island.open && closed >= SAVE_AFTER {
            memory::save(&win, false);
        }
        closed = if island.open { 0 } else { closed.saturating_add(1) };
        if closed == SAVE_AFTER {
            memory::save(&win, true);
        }
        if clickable != Some(over && !away) {
            clickable = Some(over && !away);
            let _ = win.set_ignore_cursor_events(!(over && !away));
        }
        inside = if over && !away { inside.saturating_add(1) } else { 0 };
        if RELEASE_AT.contains(&inside) {
            hover::release_behind(&win);
        }
        std::thread::sleep(Duration::from_millis(60));
    }
}

/// Na primeira execução liga o início automático; depois respeita a escolha do menu.
fn first_run_autostart(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let dir = app.path().app_config_dir()?;
    let flag = dir.join("configurado");
    if !flag.exists() {
        app.autolaunch().enable()?;
        std::fs::create_dir_all(&dir)?;
        std::fs::write(flag, "")?;
    }
    Ok(())
}

fn tray(app: &AppHandle) -> tauri::Result<()> {
    let on = app.autolaunch().is_enabled().unwrap_or(false);
    let show = CheckMenuItem::with_id(app, "show", "Mostrar aba", true, true, None::<&str>)?;
    let auto = CheckMenuItem::with_id(app, "auto", "Iniciar com o Windows", true, on, None::<&str>)?;
    let menu = Menu::with_items(app, &[
        &show,
        &auto,
        &PredefinedMenuItem::separator(app)?,
        &MenuItem::with_id(app, "refresh", "Atualizar agora", true, None::<&str>)?,
        &MenuItem::with_id(app, "settings", "Trocar conta", true, None::<&str>)?,
        &PredefinedMenuItem::separator(app)?,
        &MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?,
    ])?;
    app.manage(ShowItem(show.clone()));
    let mut builder = TrayIconBuilder::new().tooltip("Commitly").menu(&menu);
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "show" => {
                let visible = show.is_checked().unwrap_or(true);
                set_hidden(app, !visible);
            }
            "auto" => {
                let launch = app.autolaunch();
                let _ = if auto.is_checked().unwrap_or(false) { launch.enable() } else { launch.disable() };
                let _ = auto.set_checked(launch.is_enabled().unwrap_or(false));
            }
            "quit" => app.exit(0),
            "settings" => {
                // A tela de entrada precisa da aba visível.
                set_hidden(app, false);
                let _ = app.emit("settings", ());
            }
            id => {
                let _ = app.emit(id, ());
            }
        })
        .build(app)?;
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            // Abrir o Commitly de novo traz a aba escondida de volta.
            set_hidden(app, false);
        }))
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .manage(Ui::default())
        .manage(github::Fetching::default())
        .manage(login::Login::default())
        .on_window_event(|win, event| {
            // Clicou em outro programa: a tela de chave não segue presa por cima dele.
            if let WindowEvent::Focused(false) = event {
                win.state::<Ui>().pinned.store(false, Relaxed);
            }
        })
        .invoke_handler(tauri::generate_handler![
            github::fetch_contributions, github::fetch_year, github::connect,
            login::login_available, login::start_login, login::open_login_page, login::finish_login, login::cancel_login,
            ranking::fetch_ranking, ranking::join_ranking, ranking::leave_ranking,
            set_pinned, set_layout, hide_tab, open_profile, open_day, open_token_page
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let _ = first_run_autostart(&handle);
            tray(&handle)?;
            let mut conf = app.config().app.windows[0].clone();
            conf.additional_browser_args = std::env::var("COMMITLY_ARGS").ok();
            tauri::WebviewWindowBuilder::from_config(&handle, &conf)?.build()?;
            std::thread::spawn(move || watch_cursor(handle));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("não foi possível iniciar o Commitly");
}
