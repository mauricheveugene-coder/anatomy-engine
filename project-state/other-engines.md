# Параллельные направления

Снимок 2026-12-03, точные данные GitHub в active-work.json. Не считать открытые PR опубликованными. Перед продолжением прочитать журнал соответствующей ветки.

## Контролы скелета
[#135](https://github.com/mauricheveugene-coder/anatomy-engine/pull/135) — IK: elbow/knee points and independent hand/foot grip rings; head `deb3e51c8877acdce60048c0a5af175ff861cfe9`; CI skipped: 4, success: 11, in_progress: 1. Требования: вместо колец локтей и коленей точки перемещения, отдельные кольца кистей/стоп для вращения, сжатия и разжатия пальцев. Следующее: завершить CI, проверить фактическое управление и согласовать с MP81, не затереть изменения engine.js.

## Anatomy Sculpt / Body
main `6afb35d714d862e08c59c19f9c8bffc939e871b0` содержит Body19 surface distance audit. Body20 — коррекция геометрии красных зон относительно основного скелета, с защитой рельефа и креплений; статус кода Body20 не подтверждён этим снимком. Проверить main push CI и наличие новой ветки/PR перед началом Body20. Не повторять уже выполненные аудиты того же SHA. Сохранить одинаковое освещение и анатомические впадины черепа. Не менять геометрию, пока обязательные проверки предшествующего этапа не пройдены.

## Связки
[#128](https://github.com/mauricheveugene-coder/anatomy-engine/pull/128), integrated MP75–MP78; head `f85d467d40781ab67b1e5f5c0a7b99407e36d560`; CI failure: 2, skipped: 4, success: 9; mergeable=false. Ошибки C20 cartilage baseline и adaptive renderer на старой базе; диагностировать, синхронизировать с main, не терять отдельный движок связок и точный контактный расчёт. Не сливать с ошибками.

## Прочие движки
Мышцы, хрящи, органы, SDF, рендерер и отдельные скульпторные адаптеры: источники — AGENTS.md, AAA-PROGRESS.md, AAA-TASKS.json, журналы и PR конкретной подсистемы. Полный список открытых PR сохранён в active-work.json; открытый PR не означает готовность. Для каждого направления добавлять отдельный журнал с фактами и следующим шагом при реальной работе, а не угадывать завершённость.

## Последняя сверка направлений
- [#128](https://github.com/mauricheveugene-coder/anatomy-engine/pull/128) MP78 — integrated ligament pipeline MP75–MP78; head f85d467d40781ab67b1e5f5c0a7b99407e36d560, CI failure: 2, skipped: 4, success: 9, merged=false, mergeable=false.
- [#135](https://github.com/mauricheveugene-coder/anatomy-engine/pull/135) IK: elbow/knee points and independent hand/foot grip rings; head deb3e51c8877acdce60048c0a5af175ff861cfe9, CI skipped: 4, success: 11, in_progress: 1, merged=false, mergeable=true.
- [#136](https://github.com/mauricheveugene-coder/anatomy-engine/pull/136) Document shared project-state checkpoint in AGENTS.md; head 7038b10c4e14978a4e550d113940ea9b3f6cefd7, CI success: 3, skipped: 2, in_progress: 1, merged=false, mergeable=true.
- [#137](https://github.com/mauricheveugene-coder/anatomy-engine/pull/137) Body20: restore current reference geometry for coccyx and sternum; head 4b86fba51c69bfbe219f762047292dce0829f1b8, CI skipped: 3, in_progress: 2, success: 6, merged=false, mergeable=true.
- Body20 #137: по описанию PR использует исходную эталонную геометрию и нормали копчика/грудины вместо экспериментальной high-poly сетки; физическая сетка, IK, крепления не меняются. Body19 P95 до коррекции: копчик 20,933 мм, грудина 1,132 мм. Точность после коррекции требует чтения результатов тестов, не считать PR слитым. Продолжить после CI и проверки геометрии, не начинать заново.
- Состояние всех областей по реестру AAA (заявлено в main, не новая проверка реализации):
  - Графика: 2 реализовано / 4, 2 открыто.
  - Скелет и IK: 2 реализовано / 4, 2 открыто.
  - Мышцы: 2 реализовано / 4, 2 открыто.
  - Связки и хрящи: 3 реализовано / 4, 1 открыто.
  - Органы и другие системы: 2 реализовано / 4, 2 открыто.
  - Многопоточность: 3 реализовано / 4, 1 открыто.
  - Память и ресурсы: 3 реализовано / 4, 1 открыто.
  - Производительность: 2 реализовано / 4, 2 открыто.
  - Устойчивость: 4 реализовано / 4, 0 открыто.
  - Качество и выпуск: 1 реализовано / 4, 3 открыто.


## SCULPT (Анатомический скульптор) — Body21.3a, синхронизация 03.12.2026
- PR №146, ветка `sculpt-body21-3-render-preparation`, текущий коммит `9a9ac0a8116fa59236fb9367b26799c05acc99c8`, база `3d70d504c5b6f6d1421accf74e0dd0d5a8d22447`, отставание 0, слияние не выполнено.
- Предыдущий `4db7596b0e4e53f9c8d9d7d5a9835bf569861add`: 5/5 активных CI успешно (47065665478, 47065665421, 47065665847, 47065665477, 47065665456), два условных импорта пропущены. Браузерный тест около 11 мин 31 сек. Артефакт 15698193345.
- Реальные результаты предыдущей версии: 4/4 кандидата, 12635 защищённых, 9330 перемещённых, 9562 изменённых нормалей, 26/26 частично восстановленных вершин, 11/46 принятых попыток, 46933 проверок пар при восстановлении. RMS (мм): левая тазовая 0.3486132235, правая тазовая 0.3675570773, левая бедренная 0.4754507007, правая бедренная 0.5189059665. P95 не ухудшился, ноль новых вырожденных/перевёрнутых треугольников и неразрешённых рисков в проверенных парах. Не переносить результаты CI на новый коммит.
- Синхронизация с main: 7 коммитов, изменён только AGENTS.md; алгоритм и workflow сохранены побайтово. Текущие проверки: [{"name":"Sculpt real mesh regression","id":47067948092,"status":"completed","conclusion":"success"},{"name":"Audit SDF coverage","id":47067948082,"status":"completed","conclusion":"success"},{"name":"Import C11 and C12 validated geometry","id":47067947938,"status":"completed","conclusion":"skipped"},{"name":"Browser regression tests","id":47067948192,"status":"in_progress","conclusion":null},{"name":"Sculpt Body21 constrained bone fit","id":47067948341,"status":"in_progress","conclusion":null},{"name":"Modular smoke tests","id":47067948139,"status":"in_progress","conclusion":null},{"name":"Import B1 rebuilt coccyx","id":47067948208,"status":"completed","conclusion":"skipped"}]. Список может ещё формироваться.
- Следующее действие: проверить все обязательные проверки точного актуального коммита, совместимость и отставание; пользователь разрешил слияние PR №146 только после успешных испытаний и синхронизации. Затем проверить main, Body21.4 — подключение подготовленных данных в экспериментальный рендер. Не считать текущие кандидаты уже загруженными в приложение; межкостные контакты, визуальная приёмка и физический iPhone не подтверждены. Реестр: 24/40, 1/10. Не сливать project-state в main.
