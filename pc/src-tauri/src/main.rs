#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod geometry;
mod github;

use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::time::Duration;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, State, WebviewWindow};
use tauri_plugin_autostart::ManagerExt;

#[derive(Default)]
struct Ui {
    /// Mantém o painel aberto enquanto a tela de chave está visível.
    pinned: AtomicBool,
    /// Escondida pelo menu da bandeja.
    hidden: AtomicBool,
}

#[tauri::command]
fn set_pinned(pinned: bool, ui: State<Ui>) {
    ui.pinned.store(pinned, Relaxed);
}

#[tauri::command]
fn open_profile(login: String) {
    if login.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        let _ = opener::open(format!("https://github.com/{login}"));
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

fn cursor_over(win: &WebviewWindow, open: bool) -> tauri::Result<bool> {
    let cursor = win.cursor_position()?;
    let origin = win.outer_position()?;
    Ok(geometry::hit(
        (cursor.x, cursor.y),
        (origin.x as f64, origin.y as f64),
        win.outer_size()?.width as f64,
        win.scale_factor()?,
        open,
    ))
}

/// A janela tem sempre o tamanho do painel aberto. Fora da parte visível ela deixa
/// o clique passar, então quem percebe o mouse é este laço, e não a página.
fn watch_cursor(app: AppHandle) {
    let Some(win) = app.get_webview_window("main") else { return };
    let ui = app.state::<Ui>();
    let (mut open, mut away) = (false, false);
    let mut clickable = None;
    let mut misses = 0;
    for tick in 0u64.. {
        if tick % 16 == 0 {
            let _ = place(&win);
            away = ui.hidden.load(Relaxed) || fullscreen_app();
            // Reenviado sempre: a página pode ter carregado depois do primeiro aviso.
            let _ = win.emit("away", away);
            let _ = win.emit("open", open);
        }
        let over = cursor_over(&win, open).unwrap_or(false);
        // Uma saída rápida (~200 ms) não fecha o painel.
        misses = if over { 0 } else { misses + 1 };
        let want = !away && (ui.pinned.load(Relaxed) || over || (open && misses < 4));
        if want != open {
            open = want;
            let _ = win.emit("open", open);
        }
        if clickable != Some(over && !away) {
            clickable = Some(over && !away);
            let _ = win.set_ignore_cursor_events(!(over && !away));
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
        &MenuItem::with_id(app, "settings", "Trocar chave", true, None::<&str>)?,
        &PredefinedMenuItem::separator(app)?,
        &MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?,
    ])?;
    let mut builder = TrayIconBuilder::new().tooltip("Commitly").menu(&menu);
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "show" => {
                let visible = show.is_checked().unwrap_or(true);
                app.state::<Ui>().hidden.store(!visible, Relaxed);
            }
            "auto" => {
                let launch = app.autolaunch();
                let _ = if auto.is_checked().unwrap_or(false) { launch.enable() } else { launch.disable() };
                let _ = auto.set_checked(launch.is_enabled().unwrap_or(false));
            }
            "quit" => app.exit(0),
            "settings" => {
                // A tela de chave precisa da aba visível.
                app.state::<Ui>().hidden.store(false, Relaxed);
                let _ = show.set_checked(true);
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
        .plugin(tauri_plugin_single_instance::init(|_, _, _| {}))
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .manage(Ui::default())
        .invoke_handler(tauri::generate_handler![
            github::fetch_contributions, github::connect, set_pinned, open_profile, open_token_page
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let _ = first_run_autostart(&handle);
            tray(&handle)?;
            std::thread::spawn(move || watch_cursor(handle));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("não foi possível iniciar o Commitly");
}
