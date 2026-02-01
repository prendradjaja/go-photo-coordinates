import { useState, useRef, useEffect } from 'react'
import { LOAD_EXAMPLE_IMAGE } from './config'

type Point = { x: number; y: number }

const DEFAULT_QUAD: Point[] = [
  { x: 25, y: 25 },
  { x: 75, y: 25 },
  { x: 75, y: 75 },
  { x: 25, y: 75 },
]

const GRID_SIZE = 5

type Mode = 'edit' | 'preview'

function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

function generateGridLines(quad: Point[], gridSize: number): string[] {
  const [topLeft, topRight, bottomRight, bottomLeft] = quad
  const lines: string[] = []

  // Horizontal lines (interpolate between left and right edges)
  for (let i = 1; i < gridSize; i++) {
    const t = i / gridSize
    const leftPoint = lerp(topLeft, bottomLeft, t)
    const rightPoint = lerp(topRight, bottomRight, t)
    lines.push(`M ${leftPoint.x} ${leftPoint.y} L ${rightPoint.x} ${rightPoint.y}`)
  }

  // Vertical lines (interpolate between top and bottom edges)
  for (let i = 1; i < gridSize; i++) {
    const t = i / gridSize
    const topPoint = lerp(topLeft, topRight, t)
    const bottomPoint = lerp(bottomLeft, bottomRight, t)
    lines.push(`M ${topPoint.x} ${topPoint.y} L ${bottomPoint.x} ${bottomPoint.y}`)
  }

  return lines
}

function App() {
  const [image, setImage] = useState<string | null>(null)
  const [quad, setQuad] = useState<Point[]>(DEFAULT_QUAD)
  const [draggingCorner, setDraggingCorner] = useState<number | null>(null)
  const [selectedCorner, setSelectedCorner] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>('edit')
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (LOAD_EXAMPLE_IMAGE) {
      setImage('/example.jpg')
    }
  }, [])

  useEffect(() => {
    if (image) {
      setQuad(DEFAULT_QUAD)
    }
  }, [image])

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
    setSelectedCorner(index)
    setDraggingCorner(index)
  }

  const ARROW_STEP = 0.5

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (selectedCorner === null || mode !== 'edit') return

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
        const current = newQuad[selectedCorner]
        newQuad[selectedCorner] = {
          x: Math.max(0, Math.min(100, current.x + delta.x)),
          y: Math.max(0, Math.min(100, current.y + delta.y)),
        }
        return newQuad
      })
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedCorner, mode])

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
          <svg className="quad-overlay" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d={quadPath} className={`quad-path ${mode === 'preview' ? 'preview' : ''}`} />
            {gridLines.map((d, i) => (
              <path key={i} d={d} className={`grid-line ${mode === 'preview' ? 'preview' : ''}`} />
            ))}
          </svg>
          {mode === 'edit' && quad.map((point, index) => (
            <div
              key={index}
              className={`quad-handle ${selectedCorner === index ? 'selected' : ''}`}
              style={{ left: `${point.x}%`, top: `${point.y}%` }}
              onMouseDown={handleCornerMouseDown(index)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default App
