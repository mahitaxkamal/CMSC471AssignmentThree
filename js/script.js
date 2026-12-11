// set margin
const margin = { top: 40, right: 130, bottom: 50, left: 60 };
const width = 960 - margin.left - margin.right;
const height = 450 - margin.top - margin.bottom;

let allData = [], dates = []
let metric = 'unemployment'
let selectedGroups = ['Recent graduates', 'College graduates']
let xDomain, xScale, yScale

const groups = ['Recent graduates', 'College graduates', 'All workers', 'Young workers']
const colorScale = d3.scaleOrdinal(groups, ['#8fa8ff', '#ff9b8a', '#c3c7dc', '#ffd27a'])
const groupLabels = { 'Recent graduates': 'Recent grads', 'College graduates': 'College grads', 'All workers': 'All workers', 'Young workers': 'Young workers' }

const metrics = ['unemployment', 'underemployment']
const userFriendlyLabels = { unemployment: 'Unemployment rate (%)', underemployment: 'Underemployment rate (%)' }
// underemployment is only reported for recent and college grads
const groupsByMetric = { unemployment: groups, underemployment: groups.slice(0, 2) }

const parseDate = d3.timeParse('%m/%d/%Y')
const formatMonth = d3.timeFormat('%b %Y')
const t = 1000;

// recession dates
const recessions = [
    { id: '1990', name: 'Early 1990s Recession', start: new Date(1990, 7, 1), end: new Date(1991, 3, 1) },
    { id: 'dot', name: 'Dot-com Recession', start: new Date(2001, 2, 1), end: new Date(2001, 10, 1) },
    { id: 'gfc', name: 'Great Recession', start: new Date(2007, 11, 1), end: new Date(2009, 5, 1) },
    { id: 'covid', name: 'COVID-19', start: new Date(2020, 1, 1), end: new Date(2020, 3, 1) }
]

// Create SVG (layers are added in the order they should be stacked)
const svg = d3.select('#timeSeries')
    .append('svg')
    .attr('viewBox', `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);

svg.append('clipPath').attr('id', 'clip')
    .append('rect').attr('width', width).attr('height', height)

svg.append('g').attr('class', 'grid')
svg.append('g').attr('class', 'bands').attr('clip-path', 'url(#clip)')
svg.append('g').attr('class', 'axis x-axis').attr('transform', `translate(0,${height})`)
svg.append('g').attr('class', 'axis y-axis')
svg.append('g').attr('class', 'lines').attr('clip-path', 'url(#clip)')
svg.append('g').attr('class', 'end-labels')
svg.append('g').attr('class', 'band-labels')
svg.append('text').attr('class', 'y-label').attr('transform', 'rotate(-90)')
    .attr('x', -height / 2).attr('y', -margin.left + 14).attr('text-anchor', 'middle')

// turns a wide csv (one column per group) into rows of {date, metric, group, value}
function toLong(rows, metricName) {
    return rows.flatMap(r => Object.keys(r).filter(k => k !== 'date')
        .map(k => ({ date: r.date, metric: metricName, group: k, value: r[k] })))
}

function init() {
    d3.csv('./data/unemployment.csv', d => ({
        date: parseDate(d.Date),
        'Young workers': +d['Young workers'],
        'All workers': +d['All workers'],
        'Recent graduates': +d['Recent graduates'],
        'College graduates': +d['College graduates']
    }))
    .then(data => {
        allData = toLong(data, 'unemployment')
        return d3.csv('./data/underemployment.csv', d => ({
            date: parseDate(d.Date),
            'Recent graduates': +d['Recent graduates'],
            'College graduates': +d['College graduates']
        }))
    })
    .then(data => {
        allData = allData.concat(toLong(data, 'underemployment'))
        dates = [...new Set(allData.map(d => +d.date))].sort(d3.ascending).map(v => new Date(v))
        xDomain = d3.extent(dates)

        setupSelector()
        addHover()
        updateAxes()
        updateVis()
        updateCaption()
    })
    .catch(error => console.error('Error loading data:', error));
}

function setupSelector() {
    // metric toggle - unemployment / underemployment
    d3.selectAll('#metricToggle button')
        .on('click', function () {
            metric = d3.select(this).attr('data-m')
            d3.selectAll('#metricToggle button').classed('on', false)
            d3.select(this).classed('on', true)
            // drop series this metric doesn't have
            selectedGroups = selectedGroups.filter(g => groupsByMetric[metric].includes(g))
            if (selectedGroups.length === 0) selectedGroups = ['Recent graduates']
            setupSeriesToggle()
            updateAxes()
            updateVis()
            updateCaption()
        })

    setupSeriesToggle()
}

function setupSeriesToggle() {
    // pne checkbox per series available for the current metric
    const labels = d3.select('#seriesToggle').selectAll('label')
        .data(groupsByMetric[metric], d => d)
        .join('label')
        .html(d => `<input type="checkbox" ${selectedGroups.includes(d) ? 'checked' : ''}>
                    <span class="dot" style="background:${colorScale(d)}"></span>${groupLabels[d]}`)

    labels.select('input').on('change', function (event, d) {
        selectedGroups = this.checked ? selectedGroups.concat(d) : selectedGroups.filter(g => g !== d)
        updateAxes()
        updateVis()
    })
}

function updateAxes() {
    // rescale to the zoom window and the series currently shown
    const inView = allData.filter(d => d.metric === metric && selectedGroups.includes(d.group) && d.date >= xDomain[0] && d.date <= xDomain[1])
    const maxY = d3.max(inView, d => d.value)

    xScale = d3.scaleTime()
        .domain(xDomain)
        .range([0, width])
    yScale = d3.scaleLinear()
        .domain([0, maxY * 1.1])
        .range([height, 0])
        .nice()

    svg.select('.x-axis').transition().duration(t).call(d3.axisBottom(xScale).ticks(8))
    svg.select('.y-axis').transition().duration(t).call(d3.axisLeft(yScale).ticks(6).tickFormat(d => d + '%'))
    svg.select('.grid').transition().duration(t).call(d3.axisLeft(yScale).ticks(6).tickSize(-width).tickFormat(''))
    svg.select('.y-label').text(userFriendlyLabels[metric])
}

function updateVis() {
    const currentData = allData.filter(d => d.metric === metric && selectedGroups.includes(d.group))
    const lastDate = dates.filter(d => d <= xDomain[1]).at(-1)
    const lineGen = d3.line()
        .x(d => xScale(d.date))
        .y(d => yScale(d.value))

    // recession enclosure annotations
    svg.select('.bands').selectAll('.band')
        .data(recessions, d => d.id)
        .join('rect')
        .attr('class', 'band')
        .attr('y', 0)
        .attr('height', height)
        .transition().duration(t)
        .attr('x', d => xScale(d.start))
        .attr('width', d => Math.max(3, xScale(d.end) - xScale(d.start)))

    svg.select('.band-labels').selectAll('text')
        .data(recessions, d => d.id)
        .join('text')
        .attr('class', 'band-label')
        .attr('y', -8)
        .text(d => d.name)
        .transition().duration(t)
        .attr('x', d => xScale(d.start))
        .attr('opacity', d => xScale(d.start) >= 0 && xScale(d.start) < width - 70 ? 1 : 0)

    // one line per series
    svg.select('.lines').selectAll('.line')
        .data(d3.groups(currentData, d => d.group), d => d[0])
        .join(
            function (enter) {
                return enter
                    .append('path')
                    .attr('class', 'line')
                    .attr('stroke', d => colorScale(d[0]))
                    .attr('d', d => lineGen(d[1]))
                    .attr('opacity', 0)
                    .transition().duration(t)
                    .attr('opacity', 1)
            },
            function (update) {
                return update
                    .transition().duration(t)
                    .attr('d', d => lineGen(d[1]))
            },
            function (exit) {
                exit
                    .transition().duration(t / 2)
                    .attr('opacity', 0)
                    .remove()
            }
        )

    // series name at the right end of each line
    svg.select('.end-labels').selectAll('text')
        .data(d3.groups(currentData, d => d.group), d => d[0])
        .join('text')
        .attr('x', width + 6)
        .style('fill', d => colorScale(d[0]))
        .text(d => groupLabels[d[0]])
        .transition().duration(t)
        .attr('y', d => yScale(d[1].find(r => +r.date === +lastDate).value) + 4)
}

function addHover() {
    // vertical guide + tooltip
    const guide = svg.append('line')
        .attr('y1', 0).attr('y2', height)
        .attr('stroke', '#e9ebf7').attr('stroke-dasharray', '4 3')
        .style('display', 'none')

    svg.append('rect')
        .attr('width', width).attr('height', height)
        .attr('fill', 'none').attr('pointer-events', 'all')
        .on('mousemove', function (event) {
            const date = dates[d3.bisectCenter(dates, xScale.invert(d3.pointer(event)[0]))]
            const values = allData.filter(d => d.metric === metric && +d.date === +date && selectedGroups.includes(d.group))
            guide.style('display', null).attr('x1', xScale(date)).attr('x2', xScale(date))
            d3.select('#tooltip')
                .style('display', 'block')
                .html(`<strong>${formatMonth(date)}</strong><br/>` +
                    values.map(v => `<span style="color:${colorScale(v.group)}">●</span> ${groupLabels[v.group]}: ${v.value.toFixed(1)}%`).join('<br/>'))
                .style('left', (event.pageX + 20) + 'px')
                .style('top', (event.pageY - 28) + 'px')
        })
        .on('mouseout', function () {
            guide.style('display', 'none')
            d3.select('#tooltip').style('display', 'none')
        })
}

function updateCaption() {
    // caption computed the data
    const word = metric === 'unemployment' ? 'unemployment' : 'underemployment'
    const series = group => allData.filter(d => d.metric === metric && d.group === group)
    const recent = series('Recent graduates')
    const college = series('College graduates')
    const gap = d3.mean(recent, (d, i) => d.value - college[i].value)
    d3.select('#storyCaption')
        .text(`Since 1990, recent grads have averaged ${Math.abs(gap).toFixed(1)} percentage points ${gap > 0 ? 'above' : 'below'} all college grads in ${word}.`)
}

window.addEventListener('load', init);