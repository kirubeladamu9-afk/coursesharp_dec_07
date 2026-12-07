import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Checkbox from '@mui/material/Checkbox'
import Container from '@mui/material/Container'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import FormControl from '@mui/material/FormControl'
import IconButton from '@mui/material/IconButton'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormGroup from '@mui/material/FormGroup'
import Grid from '@mui/material/Grid'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Pagination from '@mui/material/Pagination'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Rating from '@mui/material/Rating'
import Select from '@mui/material/Select'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded'
import FilterListRoundedIcon from '@mui/icons-material/FilterListRounded'
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded'
import ViewListRoundedIcon from '@mui/icons-material/ViewListRounded'
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded'
import { type FC, useEffect, useMemo, useState } from 'react'
import { Footer } from '@/components/footer'
import { Header } from '@/components/header'
import CourseCardItem from './course-card-item'
import { CatalogSkeletonGrid } from './catalog-skeleton'
import { ResourceError } from '@/components/resource-error'
import { type Course } from '@/interfaces/course'
import { getTaxonomy, type TaxonomySubject } from '@/services/api'
import { LimitedTextField } from '../forms/limited-text-field'
import { formatEnrollmentPrice } from '@/lib/pricing'

interface CourseMarketplacePageProps {
  courses: Course[]
  darkMode: boolean
  onToggleDarkMode: () => void
  isLoading: boolean
  error?: string | null
  onRetry?: () => void
}

type SortOrder = 'popular' | 'rating' | 'newest' | 'price-low' | 'price-high'
type CourseType = 'Self-paced' | 'Live class' | 'Practice'
type CourseView = 'grid' | 'list'

const getCourseTypes = (course: Course): CourseType[] => {
  const types: CourseType[] = []
  const lessonTypes = course.lessonTypes ?? []
  if (lessonTypes.some((type) => type !== 'live' && type !== 'practice')) types.push('Self-paced')
  if (lessonTypes.includes('live')) types.push('Live class')
  if (lessonTypes.includes('practice')) types.push('Practice')
  return types.length ? types : ['Self-paced']
}

const CourseMarketplacePage: FC<CourseMarketplacePageProps> = ({ courses, darkMode, onToggleDarkMode, isLoading, error = null, onRetry }) => {
  const [search, setSearch] = useState('')
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<number[]>([])
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([])
  const [expandedSubjectIds, setExpandedSubjectIds] = useState<number[]>([])
  const [taxonomy, setTaxonomy] = useState<TaxonomySubject[]>([])
  const [selectedLevels, setSelectedLevels] = useState<string[]>([])
  const [selectedCourseTypes, setSelectedCourseTypes] = useState<CourseType[]>([])
  const [minRating, setMinRating] = useState(0)
  const [priceRange, setPriceRange] = useState<[number, number] | null>(null)
  const [sortOrder, setSortOrder] = useState<SortOrder>('popular')
  const [viewMode, setViewMode] = useState<CourseView>(() => localStorage.getItem('coursesharp-catalog-view') === 'list' ? 'list' : 'grid')
  const [favorites, setFavorites] = useState<string[]>(() => (localStorage.getItem('coursesharp-catalog-favorites') ?? '').split(',').filter(Boolean))
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 6
  useEffect(() => {
    getTaxonomy().then(setTaxonomy).catch(() => setTaxonomy([]))
  }, [])
  const visibleSubjects = useMemo(() => taxonomy
    .filter((subject) => subject.courseCount > 0)
    .map((subject) => ({ ...subject, categories: subject.categories.filter((category) => category.courseCount > 0) })), [taxonomy])
  const subjectNames = useMemo(() => new Map(taxonomy.map((subject) => [subject.id, subject.name] as const)), [taxonomy])
  const categoryNames = useMemo(() => new Map(taxonomy.flatMap((subject) => subject.categories.map((category) => [category.id, category.name] as const))), [taxonomy])
  const levels = useMemo(() => Array.from(new Set(courses.map((course) => course.level).filter((level): level is string => Boolean(level)))).sort((a, b) => a.localeCompare(b)), [courses])
  const priceMaximum = Math.max(0, ...courses.map((course) => course.price))
  const activePriceRange = priceRange ?? [0, priceMaximum]
  const hasFilters = selectedSubjectIds.length > 0 || selectedCategoryIds.length > 0 || selectedLevels.length > 0 || selectedCourseTypes.length > 0 || minRating > 0 || activePriceRange[0] > 0 || activePriceRange[1] < priceMaximum
  const visibleCourses = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return courses
      .filter((course) => (selectedSubjectIds.length === 0 && selectedCategoryIds.length === 0) || (course.subjectId != null && selectedSubjectIds.includes(course.subjectId)) || (course.categoryId != null && selectedCategoryIds.includes(course.categoryId)))
      .filter((course) => selectedLevels.length === 0 || selectedLevels.includes(course.level ?? ''))
      .filter((course) => selectedCourseTypes.length === 0 || getCourseTypes(course).some((type) => selectedCourseTypes.includes(type)))
      .filter((course) => course.rating >= minRating)
      .filter((course) => course.price >= activePriceRange[0] && course.price <= activePriceRange[1])
      .filter((course) => !query || `${course.title} ${course.description ?? ''} ${course.category}`.toLocaleLowerCase().includes(query))
      .sort((a, b) => {
        if (sortOrder === 'rating') return b.rating - a.rating || b.ratingCount - a.ratingCount
        if (sortOrder === 'newest') return (Date.parse(b.createdAt ?? '') || Number(b.id)) - (Date.parse(a.createdAt ?? '') || Number(a.id))
        if (sortOrder === 'price-low') return a.price - b.price
        if (sortOrder === 'price-high') return b.price - a.price
        return b.ratingCount - a.ratingCount || b.rating - a.rating
      })
  }, [activePriceRange, courses, minRating, search, selectedCategoryIds, selectedCourseTypes, selectedLevels, selectedSubjectIds, sortOrder])
  const pageCount = Math.max(1, Math.ceil(visibleCourses.length / pageSize))
  const pageCourses = visibleCourses.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const activeFilters = [
    ...selectedSubjectIds.map((id) => ({ key: 'subject', value: String(id), label: subjectNames.get(id) ?? '', remove: () => setSelectedSubjectIds((current) => current.filter((item) => item !== id)) })),
    ...selectedCategoryIds.map((id) => ({ key: 'category', value: String(id), label: categoryNames.get(id) ?? '', remove: () => setSelectedCategoryIds((current) => current.filter((item) => item !== id)) })),
    ...selectedLevels.map((value) => ({ key: 'level', value, label: value, remove: () => setSelectedLevels((current) => current.filter((item) => item !== value)) })),
    ...selectedCourseTypes.map((value) => ({ key: 'type', value, label: value, remove: () => setSelectedCourseTypes((current) => current.filter((item) => item !== value)) })),
    ...(minRating > 0 ? [{ key: 'rating', value: String(minRating), label: `${minRating.toFixed(1)}+ stars`, remove: () => setMinRating(0) }] : []),
    ...(activePriceRange[0] > 0 || activePriceRange[1] < priceMaximum ? [{ key: 'price', value: `${activePriceRange[0]}-${activePriceRange[1]}`, label: `${formatEnrollmentPrice(activePriceRange[0])}–${formatEnrollmentPrice(activePriceRange[1])}`, remove: () => setPriceRange(null) }] : []),
    ...(search ? [{ key: 'search', value: search, label: `Search: ${search}`, remove: () => setSearch('') }] : []),
  ]
  const handleViewChange = (_event: unknown, nextView: CourseView | null) => {
    if (!nextView) return
    setViewMode(nextView)
    localStorage.setItem('coursesharp-catalog-view', nextView)
  }
  const toggleFavorite = (id: Course['id']) => setFavorites((current) => current.includes(String(id)) ? current.filter((item) => item !== String(id)) : [...current, String(id)])
  useEffect(() => localStorage.setItem('coursesharp-catalog-favorites', favorites.join(',')), [favorites])

  const clearFilters = () => {
    setSearch('')
    setSelectedSubjectIds([])
    setSelectedCategoryIds([])
    setExpandedSubjectIds([])
    setSelectedLevels([])
    setSelectedCourseTypes([])
    setMinRating(0)
    setPriceRange(null)
    setCurrentPage(1)
  }
  const filterPanel = <Paper elevation={0} component="aside" aria-label="Course filters" sx={{ p: { xs: 2, sm: 2.5 }, border: 1, borderColor: 'divider', borderRadius: 3, backgroundColor: 'background.paper', position: { md: 'sticky' }, top: { md: 24 } }}>
    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
      <Typography variant="h6" sx={{ fontWeight: 750 }}>Filters</Typography>
      {(hasFilters || search) && <Button size="small" onClick={clearFilters}>Clear all</Button>}
    </Stack>
    <Divider />
    <Box sx={{ py: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Subject</Typography>
      {visibleSubjects.length ? <Stack spacing={0.25} sx={{ maxHeight: 360, overflowY: 'auto', pr: 0.5 }}>{visibleSubjects.map((subject) => { const isExpanded = expandedSubjectIds.includes(subject.id); return <Box key={subject.id}><Stack direction="row" alignItems="center"><FormControlLabel sx={{ flex: 1, minWidth: 0, ml: 0, mr: 0, minHeight: 34 }} control={<Checkbox size="small" checked={selectedSubjectIds.includes(subject.id)} onChange={(event) => { setSelectedSubjectIds((current) => event.target.checked ? [...current, subject.id] : current.filter((value) => value !== subject.id)); setCurrentPage(1) }} />} label={<Typography variant="body2" sx={{ fontWeight: 600 }}>{subject.name} <Typography component="span" variant="caption" color="text.secondary">({subject.courseCount})</Typography></Typography>} /><IconButton size="small" onClick={() => setExpandedSubjectIds((current) => isExpanded ? current.filter((id) => id !== subject.id) : [...current, subject.id])} aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${subject.name} categories`} aria-expanded={isExpanded}><ExpandMoreRounded fontSize="small" sx={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 160ms ease' }} /></IconButton></Stack>{isExpanded && <FormGroup sx={{ pl: 3.5, pb: 0.5 }}>{subject.categories.map((category) => <FormControlLabel key={category.id} control={<Checkbox size="small" checked={selectedCategoryIds.includes(category.id)} onChange={(event) => { setSelectedCategoryIds((current) => event.target.checked ? [...current, category.id] : current.filter((value) => value !== category.id)); setCurrentPage(1) }} />} label={<Typography variant="body2">{category.name} <Typography component="span" variant="caption" color="text.secondary">({category.courseCount})</Typography></Typography>} sx={{ ml: 0, mr: 0, minHeight: 32 }} />)}</FormGroup>}</Box> })}</Stack> : <Typography variant="body2" color="text.secondary">No subjects available</Typography>}
    </Box>
    <Divider />
    <Box sx={{ py: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 0.5, fontWeight: 700 }}>Price range</Typography>
      {courses.length === 0 ? <Typography variant="caption" color="text.secondary">Price range updates when courses are available.</Typography> : priceMaximum === 0 ? <Typography variant="caption" color="text.secondary">All available courses are free.</Typography> : <>
        <Typography variant="caption" color="text.secondary">{formatEnrollmentPrice(activePriceRange[0])} – {formatEnrollmentPrice(activePriceRange[1])}</Typography>
        <Slider getAriaLabel={(index) => (index === 0 ? 'Minimum course price' : 'Maximum course price')} value={activePriceRange} min={0} max={priceMaximum} step={0.01} onChange={(_, value) => { if (Array.isArray(value)) { setPriceRange([value[0], value[1]]); setCurrentPage(1) } }} valueLabelDisplay="auto" valueLabelFormat={(value) => formatEnrollmentPrice(value)} sx={{ mt: 1, mb: 0.5, color: 'primary.main' }} />
        <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Min</Typography><Typography variant="caption" color="text.secondary">Max</Typography></Stack>
      </>}
    </Box>
    <Divider />
    <Box sx={{ py: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Level</Typography>
      {levels.length ? <FormGroup>{levels.map((level) => <FormControlLabel key={level} control={<Checkbox size="small" checked={selectedLevels.includes(level)} onChange={(event) => { setSelectedLevels((current) => event.target.checked ? [...current, level] : current.filter((value) => value !== level)); setCurrentPage(1) }} />} label={<Typography variant="body2">{level} <Typography component="span" variant="caption" color="text.secondary">({courses.filter((course) => course.level === level).length})</Typography></Typography>} sx={{ ml: 0, mr: 0, minHeight: 34 }} />)}</FormGroup> : <Typography variant="body2" color="text.secondary">No difficulty levels available</Typography>}
    </Box>
    <Divider />
    <Box sx={{ py: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Course type</Typography>
      <FormGroup>{(['Self-paced', 'Live class', 'Practice'] as CourseType[]).map((type) => <FormControlLabel key={type} control={<Checkbox size="small" checked={selectedCourseTypes.includes(type)} onChange={(event) => { setSelectedCourseTypes((current) => event.target.checked ? [...current, type] : current.filter((value) => value !== type)); setCurrentPage(1) }} />} label={<Typography variant="body2">{type} <Typography component="span" variant="caption" color="text.secondary">({courses.filter((course) => getCourseTypes(course).includes(type)).length})</Typography></Typography>} sx={{ ml: 0, mr: 0, minHeight: 34 }} />)}</FormGroup>
    </Box>
    <Divider />
    <Box sx={{ pt: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Ratings</Typography>
      <RadioGroup aria-label="Filter by minimum course rating" value={String(minRating)} onChange={(event) => { setMinRating(Number(event.target.value)); setCurrentPage(1) }}>
        {[4.5, 4, 3.5, 3].map((rating) => <FormControlLabel key={rating} value={String(rating)} control={<Radio size="small" />} label={<Stack direction="row" alignItems="center" spacing={0.75}><Rating value={rating} precision={0.5} readOnly size="small" sx={{ color: '#c18120', fontSize: 16 }} /><Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{rating.toFixed(1)} & up</Typography><Typography variant="caption" color="text.secondary">({courses.filter((course) => course.rating >= rating).length.toLocaleString()})</Typography></Stack>} sx={{ ml: 0, mr: 0, minHeight: 42 }} />)}
      </RadioGroup>
    </Box>
  </Paper>

  return <Box sx={{ minHeight: '100vh', backgroundColor: 'background.default' }}>
    <Header darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} />
    <Box component="main">
      <Box sx={{ position: 'relative', overflow: 'hidden', color: 'common.white', background: (theme) => theme.palette.mode === 'dark' ? 'linear-gradient(120deg, #102b3f 0%, #0b514b 100%)' : 'linear-gradient(120deg, #102b3f 0%, #12685d 68%, #168276 100%)' }}>
        <Box aria-hidden="true" sx={{ position: 'absolute', width: 440, height: 440, borderRadius: '50%', right: { xs: -240, md: -90 }, top: -225, border: '1px solid rgba(255,255,255,.12)', boxShadow: '0 0 0 48px rgba(255,255,255,.035), 0 0 0 96px rgba(255,255,255,.025)' }} />
        <Container maxWidth="lg" sx={{ position: 'relative', py: { xs: 6, md: 9 } }}>
          <Grid container spacing={{ xs: 4, md: 6 }} alignItems="center">
            <Grid item xs={12} md={12} lg={7}>
              <Chip icon={<AutoAwesomeOutlinedIcon />} label="THE COURSESPACE CATALOG" size="small" sx={{ mb: 2.5, px: 0.5, color: 'common.white', backgroundColor: 'rgba(255,255,255,.12)', '& .MuiChip-icon': { color: '#b9f0dd' }, fontWeight: 700, letterSpacing: '.06em' }} />
              <Typography component="h1" sx={{ maxWidth: 700, mb: 2, fontSize: { xs: '2.5rem', sm: '3.25rem', md: '4rem' }, fontWeight: 800, lineHeight: 1.05, letterSpacing: '-.045em' }}>Find the course that moves you forward.</Typography>
              <Typography sx={{ maxWidth: 590, mb: 3.5, color: 'rgba(255,255,255,.78)', fontSize: { xs: '1rem', md: '1.1rem' }, lineHeight: 1.7 }}>Explore practical learning experiences, discover new interests, and build skills at your own pace.</Typography>
            </Grid>
            <Grid item xs={12} md={5} lg={5} sx={{ display: { xs: 'none', lg: 'block' }, position: 'relative', minHeight: { xs: 220, sm: 280, md: 360 } }}>
              <Box component="img" src="/images/courses-banner-student.webp" alt="Smiling student holding a notebook with learning illustrations" sx={{ position: 'absolute', top: 77, right: 0, height: '100%', width: 'auto', maxWidth: 'none' }} />
            </Grid>
          </Grid>
        </Container>
      </Box>

      <Container id="course-catalog" maxWidth="lg" sx={{ py: { xs: 5, md: 7 }, scrollMarginTop: 24 }}>
        <Box sx={{ mb: 3.5 }}>
          <Typography variant="overline" color="primary.main" sx={{ fontWeight: 800, letterSpacing: 1.25 }}>Browse and discover</Typography>
          <Typography component="h2" variant="h4" sx={{ mt: 0.25, fontWeight: 800, letterSpacing: '-.035em' }}>Explore all courses</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.75 }}>Search the catalog or browse by subject to find your next course.</Typography>
        </Box>

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mb: 2.5, justifyContent: { md: 'space-between' } }}>
          <LimitedTextField maxLength={200} fullWidth value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1) }} placeholder="Search courses, topics, or skills" aria-label="Search courses" InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon color="action" /></InputAdornment> }} sx={{ flex: { xs: '1 1 100%', md: '0 0 400px' }, '& .MuiOutlinedInput-root': { backgroundColor: 'background.paper', borderRadius: 2 } }} />
          <Stack direction="row" spacing={1} alignItems="center" justifyContent={{ xs: 'space-between', md: 'flex-end' }}>
            <FormControl size="small" sx={{ width: { xs: 'auto', md: 220 }, flex: { xs: 1, md: '0 0 220px' }, minWidth: 0 }}>
              <Select value={sortOrder} onChange={(event) => { setSortOrder(event.target.value as SortOrder); setCurrentPage(1) }} inputProps={{ 'aria-label': 'Sort courses' }} sx={{ minHeight: 56, backgroundColor: 'background.paper', borderRadius: 2 }}>
                <MenuItem value="popular">Most Popular</MenuItem>
                <MenuItem value="rating">Highest Rated</MenuItem>
                <MenuItem value="newest">Newest</MenuItem>
                <MenuItem value="price-low">Price: Low to High</MenuItem>
                <MenuItem value="price-high">Price: High to Low</MenuItem>
              </Select>
            </FormControl>
            <ToggleButtonGroup value={viewMode} exclusive onChange={handleViewChange} size="small" aria-label="Course view" sx={{ flexShrink: 0, height: 56, backgroundColor: 'background.paper', '& .MuiToggleButton-root': { px: 1.25, color: 'text.secondary', borderColor: 'divider' }, '& .Mui-selected': { color: 'primary.main', backgroundColor: 'action.selected' } }}>
              <ToggleButton value="grid" aria-label="Grid view"><GridViewRoundedIcon /></ToggleButton>
              <ToggleButton value="list" aria-label="List view"><ViewListRoundedIcon /></ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>

        <Grid container spacing={{ xs: 2.5, md: 3 }} alignItems="flex-start">
          <Grid item xs={12} md={3} sx={{ display: { xs: 'none', md: 'block' } }}>{filterPanel}</Grid>
          <Grid item xs={12} md={9}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: activeFilters.length ? 1.5 : 1 }}>
              <Typography variant="body2" color="text.secondary">Showing <Box component="span" sx={{ color: 'text.primary', fontWeight: 700 }}>{pageCourses.length ? `${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, visibleCourses.length)}` : 0}</Box> of <Box component="span" sx={{ color: 'text.primary', fontWeight: 700 }}>{visibleCourses.length}</Box> courses</Typography>
              <Button size="small" startIcon={<FilterListRoundedIcon />} onClick={() => setMobileFiltersOpen(true)} sx={{ display: { xs: 'inline-flex', md: 'none' } }}>Filters{activeFilters.length ? ` (${activeFilters.length})` : ''}</Button>
            </Stack>
            {activeFilters.length > 0 && <Stack direction="row" flexWrap="wrap" spacing={1} useFlexGap sx={{ mb: 2 }}>
              {activeFilters.map((filter) => <Chip key={`${filter.key}-${filter.value}`} size="small" label={filter.label} onDelete={() => { filter.remove(); setCurrentPage(1) }} color="primary" variant="outlined" />)}
              <Button size="small" onClick={clearFilters}>Clear all</Button>
            </Stack>}
            {isLoading ? <CatalogSkeletonGrid label="Loading courses" /> : error && onRetry ? <ResourceError title="Courses are unavailable" message={error} onRetry={onRetry} /> : visibleCourses.length ? <>
              <Box sx={viewMode === 'grid' ? { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' }, gap: { xs: 1, md: 2 } } : { display: 'grid', gridTemplateColumns: '1fr', gap: 1 }}>
                {pageCourses.map((course) => <CourseCardItem key={course.id} item={course} viewMode={viewMode} courseTypes={getCourseTypes(course)} isFavorite={favorites.includes(String(course.id))} onToggleFavorite={toggleFavorite} />)}
              </Box>
              <Stack alignItems="center" sx={{ mt: 3 }}><Pagination count={pageCount} page={currentPage} onChange={(_, page) => { setCurrentPage(page); document.getElementById('course-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} color="primary" aria-label="Course pages" /></Stack>
            </> : <Paper variant="outlined" sx={{ p: { xs: 4, md: 6 }, textAlign: 'center', borderRadius: 3, backgroundColor: 'background.paper' }}>
              <SearchRoundedIcon color="disabled" sx={{ fontSize: 38 }} />
              <Typography variant="h6" sx={{ mt: 1, fontWeight: 700 }}>No courses match your search or filters</Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>Try adjusting your filters or using a different search term.</Typography>
              <Button variant="outlined" onClick={clearFilters}>Reset Filters</Button>
            </Paper>}
          </Grid>
        </Grid>
        <Drawer anchor="left" open={mobileFiltersOpen} onClose={() => setMobileFiltersOpen(false)} sx={{ display: { md: 'none' }, '& .MuiDrawer-paper': { width: 'min(360px, 90vw)', p: 2 } }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 750 }}>Filters</Typography>
            <IconButton aria-label="Close filters" onClick={() => setMobileFiltersOpen(false)}><CloseRoundedIcon /></IconButton>
          </Stack>
          {filterPanel}
          <Button variant="contained" onClick={() => setMobileFiltersOpen(false)} sx={{ mt: 2 }}>Show {visibleCourses.length} courses</Button>
        </Drawer>
      </Container>
    </Box>
    <Footer />
  </Box>
}

export default CourseMarketplacePage
