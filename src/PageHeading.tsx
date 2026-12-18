import type { ReactNode } from 'react'

type PageHeadingProps = {
  title: string
  description: ReactNode
  actions?: ReactNode
  leading?: ReactNode
  toolbar?: ReactNode
  className?: string
  actionClassName?: string
}

export function PageHeading({
  title, description, actions, leading, toolbar, className = 'title', actionClassName = 'title-actions',
}: PageHeadingProps) {
  return <header className={`management-heading ${className}`}>
    <div className="management-heading-copy">
      {leading}
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
    {toolbar}
    {actions&&<div className={`management-heading-actions ${actionClassName}`}>{actions}</div>}
  </header>
}
