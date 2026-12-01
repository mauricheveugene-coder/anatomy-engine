# Organs Lite V60

Four procedural thoracic structures in main WebGL scene: paired lungs, heart, diaphragm. Shared respiratory phase with V50 abdominal layer: lung expansion, 8 mm central diaphragm excursion, liver/stomach/spleen translation by 8 mm and pancreas by 3 mm in local bone frames. Individual filters, 5-second illustrative respiratory cycle and manual phase. No CT registration, cardiac contraction, rib motion or validated full thoracic collisions. Mobile browser performance not measured.

Checks in JS with mock WebGL and synthetic bone frames (32/32):
- right-lung closed mesh at 0
- right-lung closed mesh at 1
- right-lung closed mesh at 2
- left-lung closed mesh at 0
- left-lung closed mesh at 1
- left-lung closed mesh at 2
- heart closed mesh at 0
- heart closed mesh at 1
- heart closed mesh at 2
- diaphragm closed mesh at 0
- diaphragm closed mesh at 1
- diaphragm closed mesh at 2
- left-lung expands
- left-lung apex fixed
- left-lung base descends
- right-lung expands
- right-lung apex fixed
- right-lung base descends
- diaphragm center descends 8 mm
- diaphragm perimeter fixed
- hidden layer no draws
- 15 structures
- idle thorax cache
- liver descends 8 mm
- kidney anchor unaffected
- breath updates mesh
- reject nonfinite breath
- filter heart
- reset all
- spine change recomputes
- thorax hidden independently
- script syntax
