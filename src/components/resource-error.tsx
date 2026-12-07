import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import { type FC } from 'react'

export const ResourceError: FC<{ title?: string; message: string | null; onRetry: () => void }> = ({ title = 'We could not load this content', message, onRetry }) => (
  <Alert severity="error" role="alert" action={<Button color="inherit" size="small" onClick={onRetry}>Try again</Button>}>
    <strong>{title}.</strong> {message ?? 'Please try again.'}
  </Alert>
)
