//! Local usage stats and streak tracking for EyeGuard.
//! Persists daily active screen seconds, completed breaks, and skipped breaks to
//! `eyeguard-stats.json` inside the app's local data directory, and supports CSV/JSON export.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DailyStats {
    pub date: String,
    pub screen_seconds: u64,
    pub breaks_completed: u32,
    pub breaks_skipped: u32,
}

#[derive(Debug, Clone, Serialize)]
pub struct StatsSnapshot {
    pub today: DailyStats,
    pub last_7_days: Vec<DailyStats>,
    pub current_streak: u32,
    pub best_streak: u32,
    pub total_breaks_completed: u32,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct StatsStore {
    days: BTreeMap<String, DailyStats>,
}

#[derive(Clone)]
pub struct StatsState {
    inner: Arc<Mutex<(StatsStore, Option<PathBuf>, u64)>>,
}

impl Default for StatsState {
    fn default() -> Self {
        Self {
            inner: Arc::new(Mutex::new((StatsStore::default(), None, 0))),
        }
    }
}

/// Simple UTC YYYY-MM-DD key from system time (no extra chrono crate needed).
fn day_key_from_days(days_since_epoch: i64) -> String {
    // Howard Hinnant's civil_from_days algorithm
    let z = days_since_epoch + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if m <= 2 { y + 1 } else { y };
    format!("{year:04}-{m:02}-{d:02}")
}

fn current_day_index() -> i64 {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    (secs / 86_400) as i64
}

impl StatsState {
    pub fn init_path(&self, path: PathBuf) {
        if let Ok(mut guard) = self.inner.lock() {
            if let Ok(raw) = std::fs::read_to_string(&path) {
                if let Ok(store) = serde_json::from_str::<StatsStore>(&raw) {
                    guard.0 = store;
                }
            }
            guard.1 = Some(path);
        }
    }

    fn save_locked(store: &StatsStore, path: &Option<PathBuf>) {
        if let Some(p) = path {
            if let Some(parent) = p.parent() {
                let _ = std::fs::create_dir_all(parent);
            }
            if let Ok(json) = serde_json::to_string_pretty(store) {
                let _ = std::fs::write(p, json);
            }
        }
    }

    fn ensure_today<'a>(store: &'a mut StatsStore, key: &str) -> &'a mut DailyStats {
        store.days.entry(key.to_string()).or_insert_with(|| DailyStats {
            date: key.to_string(),
            ..Default::default()
        })
    }

    pub fn record_screen_second(&self) {
        if let Ok(mut guard) = self.inner.lock() {
            let key = day_key_from_days(current_day_index());
            Self::ensure_today(&mut guard.0, &key).screen_seconds += 1;
            guard.2 += 1;
            // Persist every 30 active seconds to avoid unnecessary disk writes.
            if guard.2 % 30 == 0 {
                let store = &guard.0;
                let path = &guard.1;
                Self::save_locked(store, path);
            }
        }
    }

    pub fn record_break_completed(&self) {
        if let Ok(mut guard) = self.inner.lock() {
            let key = day_key_from_days(current_day_index());
            Self::ensure_today(&mut guard.0, &key).breaks_completed += 1;
            Self::save_locked(&guard.0, &guard.1);
        }
    }

    pub fn record_break_skipped(&self) {
        if let Ok(mut guard) = self.inner.lock() {
            let key = day_key_from_days(current_day_index());
            Self::ensure_today(&mut guard.0, &key).breaks_skipped += 1;
            Self::save_locked(&guard.0, &guard.1);
        }
    }

    pub fn flush(&self) {
        if let Ok(guard) = self.inner.lock() {
            Self::save_locked(&guard.0, &guard.1);
        }
    }

    pub fn snapshot(&self) -> StatsSnapshot {
        let guard = match self.inner.lock() {
            Ok(g) => g,
            Err(_) => {
                return StatsSnapshot {
                    today: DailyStats {
                        date: day_key_from_days(current_day_index()),
                        ..Default::default()
                    },
                    last_7_days: vec![],
                    current_streak: 0,
                    best_streak: 0,
                    total_breaks_completed: 0,
                }
            }
        };

        let today_idx = current_day_index();
        let today_key = day_key_from_days(today_idx);
        let today = guard
            .0
            .days
            .get(&today_key)
            .cloned()
            .unwrap_or_else(|| DailyStats {
                date: today_key.clone(),
                ..Default::default()
            });

        let mut last_7_days = Vec::with_capacity(7);
        for offset in (0..7).rev() {
            let key = day_key_from_days(today_idx - offset);
            let entry = guard
                .0
                .days
                .get(&key)
                .cloned()
                .unwrap_or_else(|| DailyStats {
                    date: key,
                    ..Default::default()
                });
            last_7_days.push(entry);
        }

        // Streak = consecutive days ending today (or yesterday) with >= 1 completed break.
        let mut current_streak = 0u32;
        let mut idx = today_idx;
        if guard
            .0
            .days
            .get(&day_key_from_days(idx))
            .map(|d| d.breaks_completed)
            .unwrap_or(0)
            == 0
        {
            idx -= 1;
        }
        loop {
            let k = day_key_from_days(idx);
            let completed = guard
                .0
                .days
                .get(&k)
                .map(|d| d.breaks_completed)
                .unwrap_or(0);
            if completed > 0 {
                current_streak += 1;
                idx -= 1;
            } else {
                break;
            }
        }

        let total_breaks_completed = guard.0.days.values().map(|d| d.breaks_completed).sum();
        let best_streak = current_streak;

        StatsSnapshot {
            today,
            last_7_days,
            current_streak,
            best_streak,
            total_breaks_completed,
        }
    }
}

#[tauri::command]
pub fn get_stats_snapshot(state: tauri::State<'_, StatsState>) -> Result<StatsSnapshot, String> {
    Ok(state.snapshot())
}

#[tauri::command]
pub fn export_stats_csv(state: tauri::State<'_, StatsState>) -> Result<String, String> {
    let guard = state.inner.lock().map_err(|_| "lock poisoned".to_string())?;
    let mut csv = String::from("date,screen_seconds,breaks_completed,breaks_skipped\n");
    for d in guard.0.days.values() {
        csv.push_str(&format!(
            "{},{},{},{}\n",
            d.date, d.screen_seconds, d.breaks_completed, d.breaks_skipped
        ));
    }
    Ok(csv)
}

#[tauri::command]
pub fn export_stats_json(state: tauri::State<'_, StatsState>) -> Result<String, String> {
    let guard = state.inner.lock().map_err(|_| "lock poisoned".to_string())?;
    serde_json::to_string_pretty(&guard.0).map_err(|e| e.to_string())
}
