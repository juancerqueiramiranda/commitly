//! Decide quando o painel fica aberto. Sem janela aqui, para poder testar.

/// Leituras seguidas fora da aba (~60 ms cada) até fechar: uma saída rápida não conta.
const MISSES_TO_CLOSE: u32 = 4;

#[derive(Default)]
pub struct Island {
    pub open: bool,
    misses: u32,
}

impl Island {
    /// Devolve `true` quando o estado mudou.
    pub fn step(&mut self, over: bool, pinned: bool, away: bool) -> bool {
        self.misses = if over { 0 } else { self.misses.saturating_add(1) };
        let want = !away && (pinned || over || (self.open && self.misses < MISSES_TO_CLOSE));
        let changed = want != self.open;
        self.open = want;
        changed
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn opened() -> Island {
        let mut island = Island::default();
        assert!(island.step(true, false, false));
        island
    }

    #[test]
    fn closes_after_the_mouse_leaves() {
        let mut island = opened();
        for _ in 0..3 {
            island.step(false, false, false);
            assert!(island.open);
        }
        assert!(island.step(false, false, false));
        assert!(!island.open);
    }

    #[test]
    fn quick_exit_keeps_it_open() {
        let mut island = opened();
        for _ in 0..10 {
            island.step(false, false, false);
            island.step(true, false, false);
        }
        assert!(island.open);
    }

    #[test]
    fn unpinning_with_the_mouse_away_closes_at_once() {
        let mut island = Island::default();
        for _ in 0..10 {
            island.step(false, true, false);
        }
        assert!(island.open);
        island.step(false, false, false);
        assert!(!island.open);
    }

    #[test]
    fn away_wins_over_everything() {
        let mut island = opened();
        island.step(true, true, true);
        assert!(!island.open);
    }
}
