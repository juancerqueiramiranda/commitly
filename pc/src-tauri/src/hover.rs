//! Avisa o navegador que o mouse saiu dele quando a aba entra na frente.
//! O Windows não manda esse aviso, e a prévia da aba do Chrome ficava presa embaixo do painel.

#[cfg(windows)]
pub fn release_behind(win: &tauri::WebviewWindow) {
    use windows_sys::Win32::Foundation::{HWND, POINT, RECT};
    use windows_sys::Win32::UI::WindowsAndMessaging::*;

    const WM_MOUSELEAVE: u32 = 0x02A3;
    // Janelas do Chrome, do Edge e de outros feitos com o Chromium.
    const BROWSER: &str = "Chrome_WidgetWin_1";

    let Ok(own) = win.hwnd() else { return };
    let mut cursor = POINT { x: 0, y: 0 };
    unsafe {
        if GetCursorPos(&mut cursor) == 0 {
            return;
        }
        // Desce pelas janelas que estão atrás da nossa até a primeira que é um programa, e não um balão.
        let mut next: HWND = GetWindow(own.0 as HWND, GW_HWNDNEXT);
        while !next.is_null() {
            let mut area = RECT { left: 0, top: 0, right: 0, bottom: 0 };
            GetWindowRect(next, &mut area);
            let under = (area.left..area.right).contains(&cursor.x) && (area.top..area.bottom).contains(&cursor.y);
            if under && IsWindowVisible(next) != 0 && IsIconic(next) == 0 {
                let mut name = [0u16; 64];
                let length = GetClassNameW(next, name.as_mut_ptr(), name.len() as i32).max(0) as usize;
                if String::from_utf16_lossy(&name[..length]) == BROWSER {
                    PostMessageW(next, WM_MOUSELEAVE, 0, 0);
                    if GetWindow(next, GW_OWNER).is_null() {
                        return;
                    }
                }
            }
            next = GetWindow(next, GW_HWNDNEXT);
        }
    }
}

#[cfg(not(windows))]
pub fn release_behind(_: &tauri::WebviewWindow) {}
