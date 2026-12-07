import React, { FC } from 'react'
import Box from '@mui/material/Box'
import Grid from '@mui/material/Grid'
import Slider, { Settings } from 'react-slick'
import { useRef, useState } from 'react'
import { type Course } from '@/interfaces/course'
import Container from '@mui/material/Container'
import { useTheme, styled } from '@mui/material/styles'
import { IconButton, useMediaQuery } from '@mui/material'
import Typography from '@mui/material/Typography'
import { ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/outline'

import { CourseCardItem } from '@/components/course'
import { CatalogSkeletonGrid } from '@/components/course/catalog-skeleton'
import { ResourceError } from '@/components/resource-error'
const StyledDots = styled('ul')(({ theme }) => ({
  '&.slick-dots': {
    position: 'absolute',
    left: 0,
    bottom: -20,
    paddingLeft: theme.spacing(1),
    textAlign: 'left',
    '& li': {
      marginRight: theme.spacing(2),
      '&.slick-active>div': {
        backgroundColor: theme.palette.primary.main,
      },
    },
  },
}))

const HomePopularCourse: FC<{ courses: Course[]; isLoading?: boolean; error?: string | null; onRetry?: () => void }> = ({ courses, isLoading = false, error = null, onRetry }) => {
  const theme = useTheme()
  const matchMobileView = useMediaQuery(theme.breakpoints.down('md'))

  const sliderRef = useRef<Slider | null>(null)
  const [currentSlide, setCurrentSlide] = useState(0)

  if (isLoading) return <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}><CatalogSkeletonGrid label="Loading popular courses" /></Container>
  if (error && onRetry) return <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}><ResourceError title="Popular courses are unavailable" message={error} onRetry={onRetry} /></Container>
  if (courses.length === 0) return null

  const slidesToShow = matchMobileView ? 1 : Math.min(3, courses.length)
  const sliderConfig: Settings = {
    infinite: false,
    autoplay: true,
    speed: 300,
    slidesToShow,
    slidesToScroll: 1,
    arrows: false,
    dots: true,
    afterChange: setCurrentSlide,
    appendDots: (dots) => <StyledDots>{dots}</StyledDots>,
    customPaging: () => (
      <Box sx={{ height: 8, width: 30, backgroundColor: 'divider', display: 'inline-block', borderRadius: 4 }} />
    ),
  }

  return (
    <Box
      id="popular-course"
      sx={{
        pt: {
          xs: 6,
          md: 8,
        },
        pb: 14,
        backgroundColor: (theme) => theme.palette.mode === 'dark' ? theme.palette.background.default : '#FFFFFF',
      }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={3}>
            <Typography component="p" variant="overline" color="primary.main" sx={{ letterSpacing: 1.2, fontWeight: 800, lineHeight: 1.4 }}>POPULAR COURSES</Typography>
            <Typography component="h2" variant="h3" sx={{ mt: 0.5, maxWidth: 170, fontSize: { xs: '2rem', md: '2.5rem' }, lineHeight: 1.25, fontWeight: 800 }}>Most Popular Courses</Typography>
          </Grid>
          <Grid item xs={12} md={9} sx={{ minWidth: 0 }}>
            {courses.length > 0 && <Box sx={{ width: '100%', minWidth: 0, maxWidth: { md: courses.length === 1 ? '33.333%' : '100%' } }}>
              <Slider ref={sliderRef} {...sliderConfig}>
                {courses.map((item) => (
                  <CourseCardItem key={String(item.id)} item={item} />
                ))}
              </Slider>
            </Box>}
            {courses.length > 0 && <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: { xs: 4, md: 2 } }}>
              <IconButton
                sx={{
                  backgroundColor: 'background.paper',
                  color: 'primary.main',
                  '&:hover': { backgroundColor: 'primary.main', color: 'primary.contrastText' },
                  boxShadow: 1,
                }}
                disableRipple
                aria-label="Previous courses"
                disabled={currentSlide === 0}
                onClick={() => sliderRef.current?.slickPrev()}
              >
                <ArrowLeftIcon width={22} height={22} />
              </IconButton>
              <IconButton
                sx={{
                  backgroundColor: 'background.paper',
                  color: 'primary.main',
                  '&:hover': { backgroundColor: 'primary.main', color: 'primary.contrastText' },
                  boxShadow: 1,
                }}
                disableRipple
                aria-label="Next courses"
                disabled={currentSlide >= courses.length - slidesToShow}
                onClick={() => sliderRef.current?.slickNext()}
              >
                <ArrowRightIcon width={22} height={22} />
              </IconButton>
            </Box>}
          </Grid>
        </Grid>
      </Container>
    </Box>
  )
}

export default HomePopularCourse
