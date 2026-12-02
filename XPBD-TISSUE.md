# Experimental XPBD tissue kernel

Standalone module, not connected to live anatomy. Uses tetrahedral signed volumes, normalized local volume constraints and edge distance constraints with XPBD compliance; zero inverse mass denotes kinematic anchors. No calibrated material, Hill activation, SDF collision, or anatomical tetrahedralization yet. Caller owns anchor motion and must restore invalid external anchor poses; rejected steps roll back dynamic positions/velocities, not earlier anchor changes. Use consistent units and do not interpret compliance as Young's modulus. Based on the published XPBD method (Macklin, Müller, Chentanez, 2016, DOI 10.1145/2994258.2994272); independently written, no external code or assets copied.

Run: node tests/xpbd-tissue.cjs

## v0.2
A tapered 36-vertex, 48-tetrahedron block is compressed by moving end anchors over 90 steps, then settled for 90 steps. `step({anchors})` via the second options argument validates and atomically rolls back anchor moves along with dynamic state. Legacy `pin()` still changes positions immediately. Demo: `studio/xpbd-lab.html`. Run `node tests/xpbd-muscle-demo.cjs`. Parameters are numerical trial settings only.
