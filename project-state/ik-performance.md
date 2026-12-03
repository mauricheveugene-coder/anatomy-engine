# IK / производительность — MP81

Дата снимка: 2026-12-03. PR [#133](https://github.com/mauricheveugene-coder/anatomy-engine/pull/133), ветка perf/all-ik-scoped-frame-budget, head `393e3cc438e1bbe8d93f7ed9d2bdf3ac885fcbd3`, база `6afb35d714d862e08c59c19f9c8bffc939e871b0`. Не слит. CI на момент записи: skipped: 4, in_progress: 1, success: 12.

## Уже выполнено
- PR #130: точные пробы двух опор стоп, фиксация стоп и оптимизация таза. Merge b810c07d6fe607c5e815531701bc8d83c12b7222, 12/12 активных PR-проверок.
- MP79, 16203df: 40 сравнительных сценариев обычных колец в Chromium/WebKit, точные углы и координаты. Все 12 активных CI прошли на том SHA. Грудной отдел оставался медленным.
- MP80, a863fda: GPU-трансформация скелета, ленивое точное CPU-представление, три опорные вершины на кость для Skeleton V38. 12000 синтетических сравнений координат без расхождений. [Браузерный run 47043656027](https://github.com/mauricheveugene-coder/anatomy-engine/actions/runs/47043656027) прошёл: среднее обновление позы грудного отдела Chromium 56,74→2,86 мс, WebKit 121,56→6,31 мс. CPU-материализация вершин во время проверенного движения отсутствовала. Средняя отрисовка WebKit 35,125 мс; цель 60 FPS не достигнута.
- 3f83d39: исправлена граница извлечения GPU palette unit test, 2986 утверждений локально, [frame regression run 47044254215](https://github.com/mauricheveugene-coder/anatomy-engine/actions/runs/47044254215) success.
- MP81, 393e3cc: автоматическая мобильная GPU-палитра, rigid dental, единая очередь IK+render, профилирование стадий отрисовки. Геометрия и пороги LOD не изменены. Body19 сохранён.

## Следующий шаг
Проверить незавершённые CI текущего head, особенно [browser run 47044869417](https://github.com/mauricheveugene-coder/anatomy-engine/actions/runs/47044869417) и ligand audit. Извлечь CHEST_RENDER_PROFILE, CHEST_IK_FRAME_REPORT, CHEST_GPU_WORK, ALL_IK_PROBE_AUDIT, PELVIS_PROBE_AUDIT из журналов. Сравнить draw calls, stagesMs, mean/p95 pose/IK/render и реальную частоту кадров, не смешивать метрики. При ошибках исправлять их причины, не ослаблять проверки. Синхронизировать с PR #135 (изменения IK-колец) и новым main до слияния. Не сливать до полной проверки и выполнения критерия производительности. Физический iPhone ещё не измерен; использовать BENCHMARK-IPHONE.md. Подтверждённое завершение тестов не означает приёмку 60 FPS. Не повторять уже завершённые тесты неизменного SHA без необходимости.
