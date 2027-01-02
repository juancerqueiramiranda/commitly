//! Pede ao WebView2 para devolver memória enquanto o painel está fechado.
//!
//! A maior economia está em additionalBrowserArgs, no tauri.conf.json: sem a placa de vídeo, que
//! reservava uns 90 MB para uma janela pequena, e com os desenhos e a rede no processo principal.
//! As duas primeiras opções de lá são as que o Tauri usa quando ninguém escolhe nada.

/// `true` com a aba fechada; `false` assim que o painel abre, para a animação não esperar.
#[cfg(windows)]
pub fn save(win: &tauri::WebviewWindow, on: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::*;
    use windows_core::Interface;

    let level = if on { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW } else { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL };
    // Um WebView2 antigo não tem este pedido. O app segue igual, só não economiza.
    let _ = win.with_webview(move |view| unsafe {
        let _ = view
            .controller()
            .CoreWebView2()
            .and_then(|core| core.cast::<ICoreWebView2_19>())
            .and_then(|core| core.SetMemoryUsageTargetLevel(level));
    });
}

#[cfg(not(windows))]
pub fn save(_: &tauri::WebviewWindow, _: bool) {}
