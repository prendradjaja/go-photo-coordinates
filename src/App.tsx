import { useState, useRef } from 'react'

function App() {
  const [image, setImage] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = (event) => {
        setImage(event.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleClick = () => {
    fileInputRef.current?.click()
  }

  return (
    <div className="app">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        hidden
      />
      {!image ? (
        <div className="drop-zone" onClick={handleClick}>
          <p>Click to import an image</p>
        </div>
      ) : (
        <div className="image-container">
          <img src={image} alt="Imported" />
          <button className="change-btn" onClick={handleClick}>
            Change Image
          </button>
        </div>
      )}
    </div>
  )
}

export default App
