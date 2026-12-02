# V140 nerve route corrections

Preserves Liver V58 and M37 source. Original anatomical geometry of the bones is not used in this fixture; production joint pivots and IDs, synthetic bone bounds. Four discrete combined elbow/knee poses, including within-system contacts. Each accepted route changes one nonshared intermediate control point, at most 8 mm on one axis. Tested all changed meshes against every other mesh of the current organ module at each sampled pose, no newly detected surface pairs, topology and endpoints retained. Not continuous motion collision detection, no bone/muscle mesh collision checks, no verified anatomical accuracy or mobile rendering. No claim of total-body clearance.

{
  "structures": 301,
  "accepted": [
    {
      "id": "left-sciatic-nerve",
      "nodeId": "left-sciatic-mid",
      "shift": [
        -4,
        0,
        0
      ],
      "removed": 2
    },
    {
      "id": "right-median-nerve",
      "nodeId": "right-median-forearm",
      "shift": [
        0,
        8,
        0
      ],
      "removed": 1
    },
    {
      "id": "left-median-nerve",
      "nodeId": "left-median-forearm",
      "shift": [
        0,
        8,
        0
      ],
      "removed": 1
    }
  ],
  "stats": [
    {
      "angle": 0,
      "before": 26,
      "after": 24,
      "removed": 2,
      "added": 0
    },
    {
      "angle": 30,
      "before": 27,
      "after": 26,
      "removed": 1,
      "added": 0
    },
    {
      "angle": 60,
      "before": 27,
      "after": 26,
      "removed": 1,
      "added": 0
    },
    {
      "angle": 90,
      "before": 28,
      "after": 28,
      "removed": 0,
      "added": 0
    }
  ]
}
