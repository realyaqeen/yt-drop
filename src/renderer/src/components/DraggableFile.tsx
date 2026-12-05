import { ReactNode, DragEvent } from 'react'

interface DraggableFileProps {
  filePath: string
  iconPath?: string
  title?: string
  className?: string
  children: ReactNode
}

function DraggableFile({
  filePath,
  iconPath,
  title,
  className,
  children
}: DraggableFileProps): JSX.Element {
  const handleDragStart = (e: DragEvent<HTMLDivElement>): void => {
    // Stop the HTML5 drag so Electron's native drag can take over.
    // This is what makes FL Studio accept the drop.
    e.preventDefault()
    window.api.startDrag(filePath, iconPath)
  }

  return (
    <div
      className={className}
      draggable
      onDragStart={handleDragStart}
      title={title ?? 'اسحب الملف لأي مكان'}
    >
      {children}
    </div>
  )
}

export default DraggableFile