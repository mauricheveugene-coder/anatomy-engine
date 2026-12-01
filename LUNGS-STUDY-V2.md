# Lung Study V2

V1 preserved. V2 uses actual third posterior, sixth anterior and fourth anterior rib vertex landmarks to place the major and minor fissures. The geometric curvature amplitude is 4 mm, half-gap 0.8 mm in clipping coordinates. No new external meshes. The original whole envelope is retained, and the clipped edge may differ slightly due to piecewise triangle interpolation. Not a CT-fit model.

Actual Engine source: 8ed8f1ee66778338b8d73b1b50e0656c168e70a4. Tested 25 closed lobes at five sampled respiratory phases; finite vertices, positive volumes, nondegenerate faces and manifold oriented edges. No noncoplanar triangle intersections detected between lobes or against 108555 selected skeleton triangles, existing heart and diaphragm at these phases. No continuous, self-intersection, containment, CT or iPhone validation.

[
  {
    "phase": 0,
    "tri": 20116,
    "volume": 2887291,
    "gapLossPct": 1.441,
    "lobes": [
      [
        "right-upper",
        322946
      ],
      [
        "right-middle",
        76529
      ],
      [
        "right-lower",
        1109479
      ],
      [
        "left-upper",
        347193
      ],
      [
        "left-lower",
        1031144
      ]
    ]
  },
  {
    "phase": 0.25,
    "tri": 20118,
    "volume": 2922761,
    "gapLossPct": 1.429,
    "lobes": [
      [
        "right-upper",
        323252
      ],
      [
        "right-middle",
        77341
      ],
      [
        "right-lower",
        1127059
      ],
      [
        "left-upper",
        348846
      ],
      [
        "left-lower",
        1046262
      ]
    ]
  },
  {
    "phase": 0.5,
    "tri": 20128,
    "volume": 2957604,
    "gapLossPct": 1.418,
    "lobes": [
      [
        "right-upper",
        323569
      ],
      [
        "right-middle",
        78142
      ],
      [
        "right-lower",
        1144445
      ],
      [
        "left-upper",
        350496
      ],
      [
        "left-lower",
        1060951
      ]
    ]
  },
  {
    "phase": 0.75,
    "tri": 20130,
    "volume": 2992534,
    "gapLossPct": 1.407,
    "lobes": [
      [
        "right-upper",
        323892
      ],
      [
        "right-middle",
        78939
      ],
      [
        "right-lower",
        1161753
      ],
      [
        "left-upper",
        352134
      ],
      [
        "left-lower",
        1075817
      ]
    ]
  },
  {
    "phase": 1,
    "tri": 20118,
    "volume": 3027995,
    "gapLossPct": 1.386,
    "lobes": [
      [
        "right-upper",
        324206
      ],
      [
        "right-middle",
        79736
      ],
      [
        "right-lower",
        1179314
      ],
      [
        "left-upper",
        353764
      ],
      [
        "left-lower",
        1090975
      ]
    ]
  }
]

Comparison SVG is an orthographic render of the actual geometry, same scale, no AI-generated illustration. Studio query workspaces isolate local drafts.

References: https://pubmed.ncbi.nlm.nih.gov/22933393/ ; https://pmc.ncbi.nlm.nih.gov/articles/PMC9004548/ ; https://www.ncbi.nlm.nih.gov/books/NBK370/ .
