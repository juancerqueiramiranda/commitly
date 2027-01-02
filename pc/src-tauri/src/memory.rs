//! Pede ao WebView2 para devolver memória enquanto o painel está fechado.

/// `true` com a aba fechada; `false` assim que o painel abre, para a animação não esperar.
#[cfg(windows)]
pub fn save(win: &tauri::WebviewWindow, on: bool) {
    if std::env::var("COMMITLY_LOW").as_deref() != Ok("1") {
        return;
    }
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
