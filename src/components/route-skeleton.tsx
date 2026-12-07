import React from 'react'
import Box from '@mui/material/Box'
import Skeleton from '@mui/material/Skeleton'

export const PortalSkeleton: React.FC = () => (
  <Box aria-busy="true" aria-label="Loading portal" role="status" sx={{ display: 'flex', minHeight: '100vh', backgroundColor: 'background.default' }}>
    <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', gap: 1.5, width: 260, p: 2.5, borderRight: 1, borderColor: 'divider' }}>
      <Skeleton variant="rounded" height={36} width={160} />
      {Array.from({ length: 8 }, (_, index) => <Skeleton key={index} variant="rounded" height={34} />)}
    </Box>
    <Box sx={{ flex: 1, p: { xs: 2, md: 4 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Skeleton variant="text" height={44} width="35%" />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} variant="rounded" height={104} />)}
      </Box>
      <Skeleton variant="rounded" height={280} />
    </Box>
  </Box>
)
