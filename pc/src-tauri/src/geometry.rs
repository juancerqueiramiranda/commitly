//! Contas de posição, em pixels físicos.

/// Medidas da parte visível, sem a escala do Windows. Quem escolhe é pc/ui/size.js.
#[derive(Clone, Copy)]
pub struct Layout {
    pub tab: (f64, f64),
    pub panel: (f64, f64),
}

impl Default for Layout {
    fn default() -> Self {
        Self { tab: (92.0, 20.0), panel: (633.0, 222.0) }
    }
}

/// O mouse está sobre a parte visível, de tamanho `size`?
pub fn hit(cursor: (f64, f64), origin: (f64, f64), win_width: f64, scale: f64, size: (f64, f64)) -> bool {
    let (w, h) = size;
    let dx = (cursor.0 - (origin.0 + win_width / 2.0)).abs();
    let dy = cursor.1 - origin.1;
    dx <= w * scale / 2.0 && (0.0..=h * scale).contains(&dy)
}

/// Canto superior esquerdo que centraliza a janela no topo da área útil.
pub fn top_center(area_x: i32, area_y: i32, area_width: u32, win_width: u32) -> (i32, i32) {
    (area_x + (area_width as i32 - win_width as i32) / 2, area_y)
}

#[cfg(test)]
mod tests {
    use super::*;

    const TAB: (f64, f64) = (196.0, 30.0);
    const PANEL: (f64, f64) = (633.0, 222.0);

    #[test]
    fn closed_only_reacts_on_the_tab() {
        let at = |x, y| hit((x, y), (620.0, 0.0), 680.0, 1.0, TAB);
        assert!(at(960.0, 0.0));
        assert!(at(1057.0, 30.0));
        assert!(!at(1059.0, 10.0));
        assert!(!at(960.0, 31.0));
    }

    #[test]
    fn open_covers_the_panel() {
        assert!(hit((1200.0, 200.0), (620.0, 0.0), 680.0, 1.0, PANEL));
        assert!(!hit((960.0, 223.0), (620.0, 0.0), 680.0, 1.0, PANEL));
    }

    #[test]
    fn follows_windows_scaling() {
        // 150%: janela de 1020 px físicos, aba de 294 x 45
        assert!(hit((960.0, 45.0), (450.0, 0.0), 1020.0, 1.5, TAB));
        assert!(!hit((960.0, 46.0), (450.0, 0.0), 1020.0, 1.5, TAB));
        assert!(!hit((1108.0, 10.0), (450.0, 0.0), 1020.0, 1.5, TAB));
    }

    #[test]
    fn thin_line_reacts_at_the_screen_edge() {
        let at = |x, y| hit((x, y), (620.0, 0.0), 680.0, 1.0, (72.0, 5.0));
        assert!(at(960.0, 0.0));
        assert!(!at(960.0, 6.0));
        assert!(!at(1000.0, 0.0));
    }

    #[test]
    fn centers_on_offset_monitor() {
        assert_eq!(top_center(-1920, 40, 1920, 680), (-1300, 40));
    }
}
