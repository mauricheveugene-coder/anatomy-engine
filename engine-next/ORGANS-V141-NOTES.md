# V141 actual bone surface audit

Skeleton source blob 8ed8f1ee66778338b8d73b1b50e0656c168e70a4: 206 actual atlas-derived bone meshes, 312029 triangles, 155223 vertices. Full-resolution indexed surfaces, not synthetic boxes. Geometry tested with mock WebGL and original joint IDs; 45/90 degree tests rotate actual bone vertices and associated anchors around engine joint pivots, not a full applyPose replay. Surface contacts include legitimate interfaces and do not detect pure containment. Degenerate/invalid faces may make negative results unresolved. Runtime button reads current engine pose, full-resolution local indices and visible module meshes. No browser/device timing or automatic placement changes. Corrected fibula IDs candidate retained: true. If false, original bindings retained until route correction validates. 

[
  {
    "angle": 0,
    "structures": 301,
    "candidates": 1828,
    "checked": 1818,
    "contacts": 470,
    "unresolved": 10,
    "before": 470,
    "beforeUnresolved": 10,
    "added": [],
    "removed": [],
    "issues": {
      "bone": 1,
      "soft": 1
    },
    "bySystem": {
      "abdominal": 9,
      "thorax": 12,
      "digestive": 11,
      "vascular": 151,
      "nervous": 237,
      "lymph": 50
    },
    "work": 486276
  },
  {
    "angle": 45,
    "structures": 301,
    "candidates": 1827,
    "checked": 1817,
    "contacts": 467,
    "unresolved": 10,
    "before": 467,
    "beforeUnresolved": 10,
    "added": [],
    "removed": [],
    "issues": {
      "bone": 1,
      "soft": 1
    },
    "bySystem": {
      "abdominal": 9,
      "thorax": 12,
      "digestive": 11,
      "vascular": 150,
      "nervous": 237,
      "lymph": 48
    },
    "work": 620596
  },
  {
    "angle": 90,
    "structures": 301,
    "candidates": 1829,
    "checked": 1819,
    "contacts": 474,
    "unresolved": 10,
    "before": 474,
    "beforeUnresolved": 10,
    "added": [],
    "removed": [],
    "issues": {
      "bone": 1,
      "soft": 1
    },
    "bySystem": {
      "abdominal": 9,
      "thorax": 12,
      "digestive": 11,
      "vascular": 152,
      "nervous": 237,
      "lymph": 53
    },
    "work": 476580
  }
]
