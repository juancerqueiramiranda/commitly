//! Contas de posição, em pixels físicos. As medidas precisam bater com pc/ui/style.css.

const TAB: (f64, f64) = (196.0, 30.0);
const PANEL: (f64, f64) = (633.0, 222.0);

/// O mouse está sobre a parte visível (aba fechada ou painel aberto)?
pub fn hit(cursor: (f64, f64), origin: (f64, f64), win_width: f64, scale: f64, open: bool) -> bool {
    let (w, h) = if open { PANEL } else { TAB };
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

    #[test]
    fn closed_only_reacts_on_the_tab() {
        let at = |x, y| hit((x, y), (620.0, 0.0), 680.0, 1.0, false);
        assert!(at(960.0, 0.0));
        assert!(at(1057.0, 30.0));
        assert!(!at(1059.0, 10.0));
        assert!(!at(960.0, 31.0));
    }

    #[test]
    fn open_covers_the_panel() {
        assert!(hit((1200.0, 200.0), (620.0, 0.0), 680.0, 1.0, true));
        assert!(!hit((960.0, 223.0), (620.0, 0.0), 680.0, 1.0, true));
    }

    #[test]
    fn follows_windows_scaling() {
        // 150%: janela de 1020 px físicos, aba de 294 x 45
        assert!(hit((960.0, 45.0), (450.0, 0.0), 1020.0, 1.5, false));
        assert!(!hit((960.0, 46.0), (450.0, 0.0), 1020.0, 1.5, false));
        assert!(!hit((1108.0, 10.0), (450.0, 0.0), 1020.0, 1.5, false));
    }

    #[test]
    fn centers_on_offset_monitor() {
        assert_eq!(top_center(-1920, 40, 1920, 680), (-1300, 40));
    }
}
