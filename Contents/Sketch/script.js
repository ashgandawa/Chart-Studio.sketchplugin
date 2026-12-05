          var onRun = function(context) {
          // ========================================================
// CHART STUDIO FOR SKETCH
// Version 1.0.0
// Target: Sketch 2026.4 (Ghent)
// ========================================================

const sketch = require('sketch')
const UI = require('sketch/ui')
const Settings = require('sketch/settings')

const { Group, ShapePath, Rectangle, Style } = sketch

const SETTINGS_KEY = 'chart-studio-config-v1'

const DEFAULT_CONFIG = {
  type: 'Donut',
  diameter: 240,
  innerRadius: 65,
  startAngle: -90,
  gap: 0,
  progress: 75,
  progressColor: '#6366F1',
  trackColor: '#E5E7EB',
  segments: [
    { name: 'Segment 1', value: 40, color: '#6366F1' },
    { name: 'Segment 2', value: 35, color: '#14B8A6' },
    { name: 'Segment 3', value: 25, color: '#F59E0B' }
  ]
}


// ========================================================
// GEOMETRY
// ========================================================

function radians(degrees) {
  return degrees * Math.PI / 180
}

function point(cx, cy, radius, angle) {
  const a = radians(angle)

  return [
    cx + radius * Math.cos(a),
    cy + radius * Math.sin(a)
  ].map(n => Number(n.toFixed(6))).join(' ')
}

function arcCommands(cx, cy, r, start, sweep) {
  // Split long arcs into smaller SVG arc commands.
  // This also supports complete 360-degree circles.

  const count = Math.ceil(Math.abs(sweep) / 90)
  const step = sweep / count
  const direction = sweep >= 0 ? 1 : 0

  let path = ''

  for (let i = 1; i <= count; i++) {
    const end = start + step * i

    path += ` A ${r} ${r} 0 0 ${direction} ${
      point(cx, cy, r, end)
    }`
  }

  return path
}

function sectorPath(cx, cy, outer, inner, start, sweep) {
  if (sweep <= 0) return null

  const end = start + sweep

  let path = `M ${point(cx, cy, outer, start)}`

  path += arcCommands(
    cx, cy, outer, start, sweep
  )

  if (inner > 0) {
    path += ` L ${point(cx, cy, inner, end)}`

    path += arcCommands(
      cx, cy, inner, end, -sweep
    )
  } else {
    path += ` L ${cx} ${cy}`
  }

  return path + ' Z'
}


// ========================================================
// VECTOR LAYERS
// ========================================================

function createSegment(
  group,
  name,
  color,
  outer,
  inner,
  start,
  sweep
) {
  if (sweep <= 0) return

  const path = sectorPath(
    outer,
    outer,
    outer,
    inner,
    start,
    sweep
  )

  const layer = ShapePath.fromSVGPath(path)

  if (!layer) {
    throw new Error('Unable to create vector path.')
  }

  layer.name = name

  layer.style.fills = [
    {
      color: color,
      fillType: Style.FillType.Color,
      enabled: true
    }
  ]

  layer.style.borders = []
  layer.parent = group

  return layer
}


// ========================================================
// VALIDATION
// ========================================================

function validColor(color) {
  return typeof color === 'string' &&
    /^#[0-9a-f]{6}$/i.test(color)
}

function validate(config) {
  const validTypes = [
    'Pie',
    'Donut',
    'Progress'
  ]

  if (!validTypes.includes(config.type)) {
    throw new Error('Invalid chart type.')
  }

  if (
    !Number.isFinite(config.diameter) ||
    config.diameter <= 0 ||
    config.diameter > 10000
  ) {
    throw new Error(
      'Diameter must be between 1 and 10000.'
    )
  }

  if (
    !Number.isFinite(config.innerRadius) ||
    config.innerRadius < 0 ||
    config.innerRadius >= 100
  ) {
    throw new Error(
      'Inner radius must be between 0 and 99.99.'
    )
  }

  if (!Number.isFinite(config.startAngle)) {
    throw new Error('Invalid start angle.')
  }

  if (
    !Number.isFinite(config.gap) ||
    config.gap < 0 ||
    config.gap >= 360
  ) {
    throw new Error('Invalid segment gap.')
  }

  if (config.type === 'Progress') {
    if (
      !Number.isFinite(config.progress) ||
      config.progress < 0 ||
      config.progress > 100
    ) {
      throw new Error(
        'Progress must be between 0 and 100.'
      )
    }

    if (
      !validColor(config.progressColor) ||
      !validColor(config.trackColor)
    ) {
      throw new Error('Invalid progress colours.')
    }

    return
  }

  if (
    !Array.isArray(config.segments) ||
    config.segments.length === 0
  ) {
    throw new Error(
      'At least one segment is required.'
    )
  }

  config.segments.forEach(segment => {
    if (
      !Number.isFinite(segment.value) ||
      segment.value < 0
    ) {
      throw new Error(
        'Segment values must be non-negative numbers.'
      )
    }

    if (!validColor(segment.color)) {
      throw new Error(
        `Invalid colour: ${segment.color}`
      )
    }
  })

  const total = config.segments.reduce(
    (sum, segment) => sum + segment.value,
    0
  )

  if (Math.abs(total - 100) > 0.0001) {
    throw new Error(
      `Percentages must total 100. Current total: ${total}`
    )
  }
}


// ========================================================
// CHART GENERATION
// ========================================================

function generateChart(config, parent, x, y) {
  const diameter = config.diameter
  const outer = diameter / 2

  const inner = config.type === 'Pie'
    ? 0
    : outer * config.innerRadius / 100

  const group = new Group({
    name: `Chart / ${config.type}`,
    frame: new Rectangle(
      0, 0, diameter, diameter
    )
  })

  if (config.type === 'Progress') {
    // Background track
    createSegment(
      group,
      'Track',
      config.trackColor,
      outer,
      inner,
      config.startAngle,
      360
    )

    // Foreground progress
    createSegment(
      group,
      `Progress / ${config.progress}%`,
      config.progressColor,
      outer,
      inner,
      config.startAngle,
      config.progress * 3.6
    )

  } else {
    let angle = config.startAngle

    const active = config.segments.filter(
      segment => segment.value > 0
    )

    active.forEach((segment, index) => {
      const sweep = segment.value * 3.6

      const gap = active.length > 1
        ? Math.min(config.gap, sweep * 0.95)
        : 0

      createSegment(
        group,
        `${segment.name || 'Segment ' + (index + 1)} / ${segment.value}%`,
        segment.color,
        outer,
        inner,
        angle + gap / 2,
        sweep - gap
      )

      angle += sweep
    })
  }

  // Store the source configuration as layer metadata.

  Settings.setLayerSettingForKey(
    group,
    SETTINGS_KEY,
    JSON.stringify(config)
  )

  group.adjustToFit()

  group.parent = parent
  group.frame.x = x
  group.frame.y = y

  return group
}


// ========================================================
// NATIVE CONFIGURATION DIALOG
// ========================================================

function configToText(config) {
  return [
    `Diameter: ${config.diameter}`,
    `Inner radius: ${config.innerRadius}`,
    `Start angle: ${config.startAngle}`,
    `Gap: ${config.gap}`,
    `Progress: ${config.progress}`,
    `Progress color: ${config.progressColor}`,
    `Track color: ${config.trackColor}`,
    '',
    '# Segments: name | percentage | hex color',
    '',
    ...config.segments.map(segment =>
      `${segment.name} | ${segment.value} | ${segment.color}`
    )
  ].join('\n')
}

function parseConfig(text, type) {
  const config = JSON.parse(
    JSON.stringify(DEFAULT_CONFIG)
  )

  config.type = type
  config.segments = []

  const keys = {
    'diameter': 'diameter',
    'inner radius': 'innerRadius',
    'start angle': 'startAngle',
    'gap': 'gap',
    'progress': 'progress',
    'progress color': 'progressColor',
    'track color': 'trackColor'
  }

  const lines = String(text).split(/\r?\n/)

  lines.forEach(rawLine => {
    const line = rawLine.trim()

    if (!line || line.startsWith('#')) {
      return
    }

    if (line.includes('|')) {
      const parts = line.split('|').map(
        part => part.trim()
      )

      if (parts.length !== 3) {
        throw new Error(
          `Invalid segment: ${line}`
        )
      }

      config.segments.push({
        name: parts[0],
        value: Number(
          parts[1].replace('%', '').replace(',', '.')
        ),
        color: parts[2]
      })

      return
    }

    const separator = line.indexOf(':')

    if (separator < 0) {
      throw new Error(`Invalid setting: ${line}`)
    }

    const key = line.slice(0, separator)
      .trim().toLowerCase()

    const value = line.slice(separator + 1).trim()

    if (!keys[key]) {
      throw new Error(`Unknown setting: ${key}`)
    }

    const propertyName = keys[key]

    config[propertyName] = key.includes('color')
      ? value
      : Number(
          value.replace('%', '').replace(',', '.')
        )
  })

  return config
}


// ========================================================
// EXISTING CHART DETECTION
// ========================================================

function findChart(layer) {
  let current = layer

  while (current && current.type !== 'Page') {
    const saved = Settings.layerSettingForKey(
      current,
      SETTINGS_KEY
    )

    if (saved) {
      return {
        layer: current,
        config: typeof saved === 'string'
          ? JSON.parse(saved)
          : saved
      }
    }

    current = current.parent
  }

  return null
}


// ========================================================
// MAIN
// ========================================================

function main() {
  const document = sketch.getSelectedDocument()

  if (!document) {
    UI.alert(
      'Chart Studio',
      'Please open a Sketch document first.'
    )
    return
  }

  const selection = document.selectedLayers.layers

  const existing = selection.length === 1
    ? findChart(selection[0])
    : null

  const config = existing
    ? existing.config
    : JSON.parse(JSON.stringify(DEFAULT_CONFIG))

  UI.getInputFromUser(
    existing ? 'Edit chart type' : 'Create chart',
    {
      type: UI.INPUT_TYPE.selection,
      possibleValues: [
        'Pie',
        'Donut',
        'Progress'
      ],
      initialValue: config.type
    },
    (error, type) => {
      if (error || !type) return

      UI.getInputFromUser(
        'Chart Studio — Configuration',
        {
          initialValue: configToText(config),
          numberOfLines: 16,
          description:
            'Edit the chart settings and percentages. ' +
            'Pie and donut segments must total 100%.'
        },
        (error, value) => {
          if (error) return

          try {
            const updated = parseConfig(value, type)

            validate(updated)

            let parent = document.selectedPage
            let x = 0
            let y = 0

            if (existing) {
              parent = existing.layer.parent
              x = existing.layer.frame.x
              y = existing.layer.frame.y
            } else if (selection.length === 1) {
              const selected = selection[0]

              if (selected.isFrame) {
                parent = selected
                x = (
                  selected.frame.width - updated.diameter
                ) / 2
                y = (
                  selected.frame.height - updated.diameter
                ) / 2
              } else {
                parent = selected.parent
                x = selected.frame.x +
                  selected.frame.width + 32
                y = selected.frame.y
              }
            }

            const chart = generateChart(
              updated, parent, x, y
            )

            // Only remove the old chart after successfully
            // generating its replacement.

            if (existing) {
              existing.layer.remove()
            }

            document.selectedLayers.clear()
            chart.selected = true

            UI.message(
              existing
                ? 'Chart updated successfully'
                : 'Chart created successfully'
            )

          } catch (error) {
            UI.alert(
              'Chart Studio — Error',
              String(error.message || error)
            )
          }
        }
      )
    }
  )
}

main()
          };
          