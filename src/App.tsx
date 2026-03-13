import { useState, useRef, useEffect } from 'react'
import { LOAD_EXAMPLE_IMAGE } from './config'

type Point = { x: number; y: number }

const DEFAULT_QUAD: Point[] = [
  { x: 25, y: 25 },
  { x: 75, y: 25 },
  { x: 75, y: 75 },
  { x: 25, y: 75 },
]

// Used when LOAD_EXAMPLE_IMAGE is enabled
const EXAMPLE_QUAD: Point[] = [
  { x: 21.44491698101378, y: 9.119374321578668 },
  { x: 74.14238095735676, y: 10.544407024965905 },
  { x: 83.37112464864525, y: 88.56494753541708 },
  { x: 15.426171095390853, y: 92.48378746973196 },
]

const GRID_SIZE = 19
const DEFAULT_LEFT_OFFSET = 1 // in grid cells
const DEFAULT_BOTTOM_OFFSET = 1 // in grid cells
const DEFAULT_FONT_SIZE = 18

type Mode = 'edit' | 'preview'
type LabelColor = 'white-black' | 'black-white' | 'white' | 'black'

// Compute homography matrix mapping unit square to quad
// Returns 9-element array [h11, h12, h13, h21, h22, h23, h31, h32, h33]
function computeHomography(quad: Point[]): number[] {
  // Unit square corners -> quad corners
  // (0,0) -> topLeft, (1,0) -> topRight, (1,1) -> bottomRight, (0,1) -> bottomLeft
  const src = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ]

  // Build 8x8 system Ax = b where x = [h11,h12,h13,h21,h22,h23,h31,h32], h33 = 1
  const A: number[][] = []
  const b: number[] = []

  for (let i = 0; i < 4; i++) {
    const u = src[i].x
    const v = src[i].y
    const x = quad[i].x
    const y = quad[i].y

    A.push([u, v, 1, 0, 0, 0, -x * u, -x * v])
    b.push(x)
    A.push([0, 0, 0, u, v, 1, -y * u, -y * v])
    b.push(y)
  }

  // Gaussian elimination with partial pivoting
  const n = 8
  const aug = A.map((row, i) => [...row, b[i]])

  for (let col = 0; col < n; col++) {
    // Find pivot
    let maxRow = col
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(aug[row][col]) > Math.abs(aug[maxRow][col])) {
        maxRow = row
      }
    }
    ;[aug[col], aug[maxRow]] = [aug[maxRow], aug[col]]

    // Eliminate
    for (let row = col + 1; row < n; row++) {
      const factor = aug[row][col] / aug[col][col]
      for (let j = col; j <= n; j++) {
        aug[row][j] -= factor * aug[col][j]
      }
    }
  }

  // Back substitution
  const h = new Array(n).fill(0)
  for (let i = n - 1; i >= 0; i--) {
    h[i] = aug[i][n]
    for (let j = i + 1; j < n; j++) {
      h[i] -= aug[i][j] * h[j]
    }
    h[i] /= aug[i][i]
  }

  return [...h, 1]
}

function applyHomography(h: number[], u: number, v: number): Point {
  const x = h[0] * u + h[1] * v + h[2]
  const y = h[3] * u + h[4] * v + h[5]
  const w = h[6] * u + h[7] * v + h[8]
  return { x: x / w, y: y / w }
}

function generateGridLines(quad: Point[], gridSize: number): string[] {
  const h = computeHomography(quad)
  const lines: string[] = []

  // Horizontal lines
  for (let i = 1; i < gridSize - 1; i++) {
    const v = i / (gridSize - 1)
    const left = applyHomography(h, 0, v)
    const right = applyHomography(h, 1, v)
    lines.push(`M ${left.x} ${left.y} L ${right.x} ${right.y}`)
  }

  // Vertical lines
  for (let i = 1; i < gridSize - 1; i++) {
    const u = i / (gridSize - 1)
    const top = applyHomography(h, u, 0)
    const bottom = applyHomography(h, u, 1)
    lines.push(`M ${top.x} ${top.y} L ${bottom.x} ${bottom.y}`)
  }

  return lines
}

type CoordinateLabel = { label: string; position: Point }

// A-T, skipping I (Go convention)
const COLUMN_LABELS = 'ABCDEFGHJKLMNOPQRST'

function generateLeftCoordinateLabels(
  quad: Point[],
  gridSize: number,
  offset: number
): CoordinateLabel[] {
  const h = computeHomography(quad)
  const labels: CoordinateLabel[] = []

  // u position: offset grid cells to the left of the left edge
  const u = -offset / (gridSize - 1)

  for (let i = 1; i <= gridSize; i++) {
    // v position: 1 at bottom, gridSize at top
    const v = 1 - (i - 1) / (gridSize - 1)
    const position = applyHomography(h, u, v)
    labels.push({ label: String(i), position })
  }

  return labels
}

function generateRightCoordinateLabels(
  quad: Point[],
  gridSize: number,
  offset: number
): CoordinateLabel[] {
  const h = computeHomography(quad)
  const labels: CoordinateLabel[] = []

  // u position: offset grid cells to the right of the right edge
  const u = 1 + offset / (gridSize - 1)

  for (let i = 1; i <= gridSize; i++) {
    const v = 1 - (i - 1) / (gridSize - 1)
    const position = applyHomography(h, u, v)
    labels.push({ label: String(i), position })
  }

  return labels
}

function generateBottomCoordinateLabels(
  quad: Point[],
  gridSize: number,
  offset: number
): CoordinateLabel[] {
  const h = computeHomography(quad)
  const labels: CoordinateLabel[] = []

  // v position: offset grid cells below the bottom edge
  const v = 1 + offset / (gridSize - 1)

  for (let i = 0; i < gridSize; i++) {
    // u position: left to right
    const u = i / (gridSize - 1)
    const position = applyHomography(h, u, v)
    labels.push({ label: COLUMN_LABELS[i], position })
  }

  return labels
}

function generateTopCoordinateLabels(
  quad: Point[],
  gridSize: number,
  offset: number
): CoordinateLabel[] {
  const h = computeHomography(quad)
  const labels: CoordinateLabel[] = []

  // v position: offset grid cells above the top edge
  const v = -offset / (gridSize - 1)

  for (let i = 0; i < gridSize; i++) {
    const u = i / (gridSize - 1)
    const position = applyHomography(h, u, v)
    labels.push({ label: COLUMN_LABELS[i], position })
  }

  return labels
}

function App() {
  const [image, setImage] = useState<string | null>(null)
  const [quad, setQuad] = useState<Point[]>(DEFAULT_QUAD)
  const [draggingCorner, setDraggingCorner] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>('edit')
  const [labelColor, setLabelColor] = useState<LabelColor>('white-black')
  const [leftOffset, setLeftOffset] = useState(DEFAULT_LEFT_OFFSET)
  const [bottomOffset, setBottomOffset] = useState(DEFAULT_BOTTOM_OFFSET)
  const [fontSize, setFontSize] = useState(DEFAULT_FONT_SIZE)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (LOAD_EXAMPLE_IMAGE) {
      setImage('/example.jpg')
      setQuad(EXAMPLE_QUAD)
    }
  }, [])

  useEffect(() => {
    if (image && !LOAD_EXAMPLE_IMAGE) {
      setQuad(DEFAULT_QUAD)
    }
  }, [image])

  useEffect(() => {
    ;(window as unknown as Record<string, unknown>).printQuadCoordinates = () => {
      console.log('Quad coordinates:', JSON.stringify(quad, null, 2))
      return quad
    }
  }, [quad])

  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadFile = (file: File) => {
    if (file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = (event) => {
        setImage(event.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) loadFile(file)
  }

  const handleClick = () => {
    fileInputRef.current?.click()
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(true)
  }

  const handleDragLeave = () => {
    setDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) loadFile(file)
  }

  const handleCornerMouseDown = (index: number) => (e: React.MouseEvent) => {
    e.preventDefault()
    ;(e.target as HTMLElement).focus()
    setDraggingCorner(index)
  }

  const ARROW_STEP = 0.5

  const handleCornerKeyDown = (index: number) => (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? ARROW_STEP * 0.25 : ARROW_STEP

    const deltas: Record<string, Point> = {
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
    }

    const delta = deltas[e.key]
    if (!delta) return

    e.preventDefault()
    setQuad((prev) => {
      const newQuad = [...prev]
      const current = newQuad[index]
      newQuad[index] = {
        x: Math.max(0, Math.min(100, current.x + delta.x)),
        y: Math.max(0, Math.min(100, current.y + delta.y)),
      }
      return newQuad
    })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (draggingCorner === null || !containerRef.current) return

    const rect = containerRef.current.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100

    const clampedX = Math.max(0, Math.min(100, x))
    const clampedY = Math.max(0, Math.min(100, y))

    setQuad((prev) => {
      const newQuad = [...prev]
      newQuad[draggingCorner] = { x: clampedX, y: clampedY }
      return newQuad
    })
  }

  const handleMouseUp = () => {
    setDraggingCorner(null)
  }

  const quadPath = quad.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  const gridLines = generateGridLines(quad, GRID_SIZE)
  const leftLabels = generateLeftCoordinateLabels(quad, GRID_SIZE, leftOffset)
  const rightLabels = generateRightCoordinateLabels(quad, GRID_SIZE, leftOffset)
  const bottomLabels = generateBottomCoordinateLabels(quad, GRID_SIZE, bottomOffset)
  const topLabels = generateTopCoordinateLabels(quad, GRID_SIZE, bottomOffset)

  return (
    <div className="app">
      <div className="controls">
        <label>
          <input
            type="radio"
            name="mode"
            value="edit"
            checked={mode === 'edit'}
            onChange={() => setMode('edit')}
          />
          Edit
        </label>
        <label>
          <input
            type="radio"
            name="mode"
            value="preview"
            checked={mode === 'preview'}
            onChange={() => setMode('preview')}
          />
          Preview
        </label>
        <span className="separator" />
        <label>
          <input
            type="radio"
            name="labelColor"
            checked={labelColor === 'white-black'}
            onChange={() => setLabelColor('white-black')}
          />
          White/Black
        </label>
        <label>
          <input
            type="radio"
            name="labelColor"
            checked={labelColor === 'black-white'}
            onChange={() => setLabelColor('black-white')}
          />
          Black/White
        </label>
        <label>
          <input
            type="radio"
            name="labelColor"
            checked={labelColor === 'white'}
            onChange={() => setLabelColor('white')}
          />
          White
        </label>
        <label>
          <input
            type="radio"
            name="labelColor"
            checked={labelColor === 'black'}
            onChange={() => setLabelColor('black')}
          />
          Black
        </label>
      </div>
      <div className="controls">
        <label className="slider-label">
          Font
          <input
            type="range"
            min="8"
            max="36"
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
          />
        </label>
        <label className="slider-label">
          Left/Right
          <input
            type="range"
            min="0"
            max="3"
            step="0.1"
            value={leftOffset}
            onChange={(e) => setLeftOffset(Number(e.target.value))}
          />
        </label>
        <label className="slider-label">
          Top/Bottom
          <input
            type="range"
            min="0"
            max="3"
            step="0.1"
            value={bottomOffset}
            onChange={(e) => setBottomOffset(Number(e.target.value))}
          />
        </label>
      </div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        hidden
      />
      {!image ? (
        <div
          className={`drop-zone ${dragging ? 'dragging' : ''}`}
          onClick={handleClick}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <p>Click or drag an image here</p>
        </div>
      ) : (
        <div
          className="image-container"
          ref={containerRef}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <img src={image} alt="Imported" draggable={false} />
          {mode === 'edit' && (
            <svg className="quad-overlay" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d={quadPath} className="quad-path" />
              {gridLines.map((d, i) => (
                <path key={i} d={d} className="grid-line" />
              ))}
            </svg>
          )}
          {leftLabels.map(({ label, position }) => (
            <div
              key={`coord-left-${label}`}
              className={`coordinate-label ${labelColor}`}
              style={{ left: `${position.x}%`, top: `${position.y}%`, fontSize }}
            >
              {label}
            </div>
          ))}
          {rightLabels.map(({ label, position }) => (
            <div
              key={`coord-right-${label}`}
              className={`coordinate-label ${labelColor}`}
              style={{ left: `${position.x}%`, top: `${position.y}%`, fontSize }}
            >
              {label}
            </div>
          ))}
          {bottomLabels.map(({ label, position }) => (
            <div
              key={`coord-bottom-${label}`}
              className={`coordinate-label ${labelColor}`}
              style={{ left: `${position.x}%`, top: `${position.y}%`, fontSize }}
            >
              {label}
            </div>
          ))}
          {topLabels.map(({ label, position }) => (
            <div
              key={`coord-top-${label}`}
              className={`coordinate-label ${labelColor}`}
              style={{ left: `${position.x}%`, top: `${position.y}%`, fontSize }}
            >
              {label}
            </div>
          ))}
          {mode === 'edit' && quad.map((point, index) => {
            const tabOrder = [1, 2, 4, 3]
            return (
              <div
                key={index}
                className="quad-handle"
                tabIndex={tabOrder[index]}
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
                onMouseDown={handleCornerMouseDown(index)}
                onKeyDown={handleCornerKeyDown(index)}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

export default App
