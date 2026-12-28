/** No iPhone, o botão principal passa a ser o do widget, e não o do Windows. */
export function highlightPlatform(): void {
  const onIphone = /iPhone|iPad/.test(navigator.userAgent);
  document.documentElement.classList.toggle("on-iphone", onIphone);
}
