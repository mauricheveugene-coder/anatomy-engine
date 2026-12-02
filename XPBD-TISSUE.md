# Experimental XPBD tissue kernel

Standalone module, not connected to live anatomy. Uses tetrahedral signed volumes, normalized local volume constraints and edge distance constraints with XPBD compliance; zero inverse mass denotes kinematic anchors. No calibrated material, Hill activation, SDF collision, or anatomical tetrahedralization yet. Caller owns anchor motion and must restore invalid external anchor poses; rejected steps roll back dynamic positions/velocities, not earlier anchor changes. Use consistent units and do not interpret compliance as Young's modulus. Based on the published XPBD method (Macklin, Müller, Chentanez, 2016, DOI 10.1145/2994258.2994272); independently written, no external code or assets copied.

Run: node tests/xpbd-tissue.cjs
