import { useState, useRef, useEffect } from 'react'
import { LOAD_EXAMPLE_IMAGE } from './config'

type Point = { x: number; y: number }

const DEFAULT_QUAD: Point[] = [
  { x: 25, y: 25 },
  { x: 75, y: 25 },
  { x: 75, y: 75 },
  { x: 25, y: 75 },
]

type Mode = 'edit' | 'preview'

function App() {
  const [image, setImage] = useState<string | null>(null)
  const [quad, setQuad] = useState<Point[]>(DEFAULT_QUAD)
  const [draggingCorner, setDraggingCorner] = useState<number | null>(null)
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
    setDraggingCorner(index)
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
          </svg>
          {mode === 'edit' && quad.map((point, index) => (
            <div
              key={index}
              className="quad-handle"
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
