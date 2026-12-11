// set margin
const margin = { top: 40, right: 130, bottom: 50, left: 60 };
const width = 960 - margin.left - margin.right;
const height = 450 - margin.top - margin.bottom;

let allData = [],
  dates = [];
let metric = "unemployment";
let selectedGroups = ["Recent graduates", "College graduates"];
let xDomain, xScale, yScale;

const groups = [
  "Recent graduates",
  "College graduates",
  "All workers",
  "Young workers",
];
const colorScale = d3.scaleOrdinal(groups, [
  "#8fa8ff",
  "#ff9b8a",
  "#c3c7dc",
  "#ffd27a",
]);
const groupLabels = {
  "Recent graduates": "Recent grads",
  "College graduates": "College grads",
  "All workers": "All workers",
  "Young workers": "Young workers",
};

const metrics = ["unemployment", "underemployment"];
const userFriendlyLabels = {
  unemployment: "Unemployment rate (%)",
  underemployment: "Underemployment rate (%)",
};
// underemployment is only reported for recent and college grads
const groupsByMetric = {
  unemployment: groups,
  underemployment: groups.slice(0, 2),
};

const parseDate = d3.timeParse("%m/%d/%Y");
const formatMonth = d3.timeFormat("%b %Y");
const t = 1000;

// recession dates
const recessions = [
  {
    id: "1990",
    name: "Early 1990s Recession",
    start: new Date(1990, 7, 1),
    end: new Date(1991, 3, 1),
  },
  {
    id: "dot",
    name: "Dot-com Recession",
    start: new Date(2001, 3, 1),
    end: new Date(2001, 11, 1),
  },
  {
    id: "gfc",
    name: "Great Recession",
    start: new Date(2007, 12, 1),
    end: new Date(2009, 6, 1),
  },
  {
    id: "covid",
    name: "COVID-19 Recession",
    start: new Date(2020, 2, 1),
    end: new Date(2020, 4, 1),
  },
];

// Create SVG (layers are added in the order they should be stacked)
const svg = d3
  .select("#timeSeries")
  .append("svg")
  .attr(
    "viewBox",
    `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`,
  )
  .append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

svg
  .append("clipPath")
  .attr("id", "clip")
  .append("rect")
  .attr("width", width)
  .attr("height", height);

svg.append("g").attr("class", "grid");
svg.append("g").attr("class", "bands").attr("clip-path", "url(#clip)");
svg
  .append("g")
  .attr("class", "axis x-axis")
  .attr("transform", `translate(0,${height})`);
svg.append("g").attr("class", "axis y-axis");
svg.append("g").attr("class", "lines").attr("clip-path", "url(#clip)");
svg.append("g").attr("class", "end-labels");
svg.append("g").attr("class", "band-labels");
svg
  .append("text")
  .attr("class", "y-label")
  .attr("transform", "rotate(-90)")
  .attr("x", -height / 2)
  .attr("y", -margin.left + 14)
  .attr("text-anchor", "middle");

// turns a wide csv (one column per group) into rows of {date, metric, group, value}
function toLong(rows, metricName) {
  return rows.flatMap((r) =>
    Object.keys(r)
      .filter((k) => k !== "date")
      .map((k) => ({
        date: r.date,
        metric: metricName,
        group: k,
        value: r[k],
      })),
  );
}

function init() {
  d3.csv("./data/unemployment.csv", (d) => ({
    date: parseDate(d.Date),
    "Young workers": +d["Young workers"],
    "All workers": +d["All workers"],
    "Recent graduates": +d["Recent graduates"],
    "College graduates": +d["College graduates"],
  }))
    .then((data) => {
      allData = toLong(data, "unemployment");
      return d3.csv("./data/underemployment.csv", (d) => ({
        date: parseDate(d.Date),
        "Recent graduates": +d["Recent graduates"],
        "College graduates": +d["College graduates"],
      }));
    })
    .then((data) => {
      allData = allData.concat(toLong(data, "underemployment"));
      dates = [...new Set(allData.map((d) => +d.date))]
        .sort(d3.ascending)
        .map((v) => new Date(v));
      xDomain = d3.extent(dates);

      setupSelector();
      addHover();
      updateAxes();
      updateVis();
      updateCaption();
    })
    .catch((error) => console.error("Error loading data:", error));
}

function setupSelector() {
  // metric toggle - unemployment / underemployment
  d3.selectAll("#metricToggle button").on("click", function () {
    metric = d3.select(this).attr("data-m");
    d3.selectAll("#metricToggle button").classed("on", false);
    d3.select(this).classed("on", true);
    // drop series this metric doesn't have
    selectedGroups = selectedGroups.filter((g) =>
      groupsByMetric[metric].includes(g),
    );
    if (selectedGroups.length === 0) selectedGroups = ["Recent graduates"];
    setupSeriesToggle();
    updateAxes();
    updateVis();
    updateCaption();
  });

  setupSeriesToggle();
}

function setupSeriesToggle() {
  // pne checkbox per series available for the current metric
  const labels = d3
    .select("#seriesToggle")
    .selectAll("label")
    .data(groupsByMetric[metric], (d) => d)
    .join("label")
    .html(
      (
        d,
      ) => `<input type="checkbox" ${selectedGroups.includes(d) ? "checked" : ""}>
                    <span class="dot" style="background:${colorScale(d)}"></span>${groupLabels[d]}`,
    );

  labels.select("input").on("change", function (event, d) {
    selectedGroups = this.checked
      ? selectedGroups.concat(d)
      : selectedGroups.filter((g) => g !== d);
    updateAxes();
    updateVis();
  });
}

function updateAxes() {
  // rescale to the zoom window and the series currently shown
  const inView = allData.filter(
    (d) =>
      d.metric === metric &&
      selectedGroups.includes(d.group) &&
      d.date >= xDomain[0] &&
      d.date <= xDomain[1],
  );
  const maxY = d3.max(inView, (d) => d.value);

  xScale = d3.scaleTime().domain(xDomain).range([0, width]);
  yScale = d3
    .scaleLinear()
    .domain([0, maxY * 1.1])
    .range([height, 0])
    .nice();

  svg
    .select(".x-axis")
    .transition()
    .duration(t)
    .call(d3.axisBottom(xScale).ticks(8));
  svg
    .select(".y-axis")
    .transition()
    .duration(t)
    .call(
      d3
        .axisLeft(yScale)
        .ticks(6)
        .tickFormat((d) => d + "%"),
    );
  svg
    .select(".grid")
    .transition()
    .duration(t)
    .call(d3.axisLeft(yScale).ticks(6).tickSize(-width).tickFormat(""));
  svg.select(".y-label").text(userFriendlyLabels[metric]);
}

function updateVis() {
  const currentData = allData.filter(
    (d) => d.metric === metric && selectedGroups.includes(d.group),
  );
  const lastDate = dates.filter((d) => d <= xDomain[1]).at(-1);
  const lineGen = d3
    .line()
    .x((d) => xScale(d.date))
    .y((d) => yScale(d.value));

  // recession enclosure annotations
  svg
    .select(".bands")
    .selectAll(".band")
    .data(recessions, (d) => d.id)
    .join("rect")
    .attr("class", "band")
    .attr("y", 0)
    .attr("height", height)
    .transition()
    .duration(t)
    .attr("x", (d) => xScale(d.start))
    .attr("width", (d) => Math.max(3, xScale(d.end) - xScale(d.start)));

  svg
    .select(".band-labels")
    .selectAll("text")
    .data(recessions, (d) => d.id)
    .join("text")
    .attr("class", "band-label")
    .attr("y", -8)
    .text((d) => d.name)
    .transition()
    .duration(t)
    .attr("x", (d) => xScale(d.start))
    .attr("opacity", (d) =>
      xScale(d.start) >= 0 && xScale(d.start) < width - 70 ? 1 : 0,
    );

  // one line per series
  svg
    .select(".lines")
    .selectAll(".line")
    .data(
      d3.groups(currentData, (d) => d.group),
      (d) => d[0],
    )
    .join(
      function (enter) {
        return enter
          .append("path")
          .attr("class", "line")
          .attr("stroke", (d) => colorScale(d[0]))
          .attr("d", (d) => lineGen(d[1]))
          .attr("opacity", 0)
          .transition()
          .duration(t)
          .attr("opacity", 1);
      },
      function (update) {
        return update
          .transition()
          .duration(t)
          .attr("d", (d) => lineGen(d[1]));
      },
      function (exit) {
        exit
          .transition()
          .duration(t / 2)
          .attr("opacity", 0)
          .remove();
      },
    );

  // series name at the right end of each line
  svg
    .select(".end-labels")
    .selectAll("text")
    .data(
      d3.groups(currentData, (d) => d.group),
      (d) => d[0],
    )
    .join("text")
    .attr("x", width + 6)
    .style("fill", (d) => colorScale(d[0]))
    .text((d) => groupLabels[d[0]])
    .transition()
    .duration(t)
    .attr(
      "y",
      (d) => yScale(d[1].find((r) => +r.date === +lastDate).value) + 4,
    );
}

function addHover() {
  // vertical guide + tooltip
  const guide = svg
    .append("line")
    .attr("y1", 0)
    .attr("y2", height)
    .attr("stroke", "#e9ebf7")
    .attr("stroke-dasharray", "4 3")
    .style("display", "none");

  svg
    .append("rect")
    .attr("width", width)
    .attr("height", height)
    .attr("fill", "none")
    .attr("pointer-events", "all")
    .on("mousemove", function (event) {
      const date =
        dates[d3.bisectCenter(dates, xScale.invert(d3.pointer(event)[0]))];
      const values = allData.filter(
        (d) =>
          d.metric === metric &&
          +d.date === +date &&
          selectedGroups.includes(d.group),
      );
      guide
        .style("display", null)
        .attr("x1", xScale(date))
        .attr("x2", xScale(date));
      d3.select("#tooltip")
        .style("display", "block")
        .html(
          `<strong>${formatMonth(date)}</strong><br/>` +
            values
              .map(
                (v) =>
                  `<span style="color:${colorScale(v.group)}">●</span> ${groupLabels[v.group]}: ${v.value.toFixed(1)}%`,
              )
              .join("<br/>"),
        )
        .style("left", event.pageX + 20 + "px")
        .style("top", event.pageY - 28 + "px");
    })
    .on("mouseout", function () {
      guide.style("display", "none");
      d3.select("#tooltip").style("display", "none");
    });
}

function updateCaption() {
  // caption computed the data
  const word = metric === "unemployment" ? "unemployment" : "underemployment";
  const series = (group) =>
    allData.filter((d) => d.metric === metric && d.group === group);
  const recent = series("Recent graduates");
  const college = series("College graduates");
  const gap = d3.mean(recent, (d, i) => d.value - college[i].value);
  d3.select("#storyCaption").text(
    `Since 1990, recent grads have averaged ${Math.abs(gap).toFixed(1)} percentage points ${gap > 0 ? "above" : "below"} all college grads in ${word}.`,
  );
}

// color key for the scatterplot: one swatch per sector
function buildSectorKey() {
  d3.select("#sectorKey")
    .selectAll("span.key-item")
    .data(sectorNames)
    .join("span")
    .attr("class", "key-item")
    .html(
      (d) =>
        `<span class="key-swatch" style="background:${sectorColor(d)}"></span>${d}`,
    );
}

/* ============================================================
   PART 2: Majors scatterplot
   ============================================================ */

const scMargin = { top: 20, right: 30, bottom: 50, left: 60 };
const scW = 960 - scMargin.left - scMargin.right;
const scH = 520 - scMargin.top - scMargin.bottom;

// semantic grouping of majors
const sectorMap = {
  "Engineering & Computing": [
    "Architecture",
    "Information Systems & Management",
    "Computer Science",
    "General Engineering",
    "Aerospace Engineering",
    "Chemical Engineering",
    "Civil Engineering",
    "Computer Engineering",
    "Electrical Engineering",
    "Industrial Engineering",
    "Mechanical Engineering",
    "Miscellaneous Engineering",
    "Construction Services",
    "Engineering Technologies",
    "Miscellaneous Technologies",
  ],
  "Natural Sciences & Math": [
    "Agriculture",
    "Animal and Plant Sciences",
    "Environmental Studies",
    "Biology",
    "Biochemistry",
    "Miscellaneous Biological Science",
    "Mathematics",
    "Chemistry",
    "Earth Sciences",
    "Physics",
    "Miscellaneous Physical Sciences",
  ],
  Health: [
    "Nutrition Sciences",
    "Health Services",
    "Medical Technicians",
    "Nursing",
    "Pharmacy",
    "Treatment Therapy",
  ],
  Business: [
    "Leisure and Hospitality",
    "General Business",
    "Accounting",
    "Business Management",
    "Business Analytics",
    "Marketing",
    "Finance",
  ],
  "Social Sciences & Policy": [
    "Ethnic Studies",
    "Psychology",
    "Criminal Justice",
    "Public Policy and Law",
    "Social Services",
    "Anthropology",
    "Economics",
    "Geography",
    "Political Science",
    "Sociology",
    "General Social Sciences",
    "International Affairs",
  ],
  Humanities: [
    "Foreign Language",
    "English Language",
    "Liberal Arts",
    "Interdisciplinary Studies",
    "Philosophy",
    "Theology and Religion",
    "Art History",
    "History",
  ],
  "Arts & Communications": [
    "Communications",
    "Journalism",
    "Mass Media",
    "Advertising and Public Relations",
    "Fine Arts",
    "Performing Arts",
    "Commercial Art & Graphic Design",
  ],
  Education: [
    "General Education",
    "Early Childhood Education",
    "Elementary Education",
    "Secondary Education",
    "Special Education",
    "Miscellaneous Education",
    "Family and Consumer Sciences",
  ],
};
const sectorNames = Object.keys(sectorMap);
const sectorOf = {};
sectorNames.forEach((s) => sectorMap[s].forEach((mj) => (sectorOf[mj] = s)));

const sectorColor = d3.scaleOrdinal(sectorNames, [
  "#8fa8ff",
  "#7fd8b0",
  "#ff9b8a",
  "#ffd27a",
  "#c9a6ff",
  "#7cd3e8",
  "#ff8fc4",
  "#c3c7dc",
]);

const activeSectors = new Set(sectorNames); // sectors currently shown
const pinnedMajors = new Set(); // pinned major names
let majorData = [],
  majorOverall;
let scX, scY, scR, scSvg;

function initScatter() {
  scSvg = d3
    .select("#scatter")
    .append("svg")
    .attr(
      "viewBox",
      `0 0 ${scW + scMargin.left + scMargin.right} ${scH + scMargin.top + scMargin.bottom}`,
    )
    .append("g")
    .attr("transform", `translate(${scMargin.left},${scMargin.top})`);

  scX = d3.scaleLinear().range([0, scW]);
  scY = d3.scaleLinear().range([scH, 0]);
  scR = d3.scaleSqrt().range([4, 16]); // sqrt so area, not radius, tracks wage

  // layers, in stacking order
  scSvg.append("g").attr("class", "grid");
  scSvg
    .append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${scH})`);
  scSvg.append("g").attr("class", "axis y-axis");
  scSvg.append("g").attr("class", "refs");
  scSvg.append("g").attr("class", "dots");
  scSvg.append("g").attr("class", "pin-labels");
  scSvg
    .append("text")
    .attr("class", "x-label")
    .attr("x", scW / 2)
    .attr("y", scH + 42)
    .attr("text-anchor", "middle")
    .text("Unemployment rate (%)");
  scSvg
    .append("text")
    .attr("class", "y-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -scH / 2)
    .attr("y", -scMargin.left + 14)
    .attr("text-anchor", "middle")
    .text("Underemployment rate (%)");
  d3.csv("./data/outcomes_by_major.csv", (d) => ({
    major: d.Major,
    unemp: +d["Unemployment Rate"],
    underemp: +d["Underemployment Rate"],
    early: +d["Median Wage Early Career"].replace(/,/g, ""),
    mid: +d["Median Wage Mid-Career"].replace(/,/g, ""),
    grad: +d["Share with Graduate Degree"],
    sector: sectorOf[d.Major],
  }))
    .then((rows) => {
      majorOverall = rows.find((d) => d.major === "Overall");
      majorData = rows.filter((d) => d.major !== "Overall");
      majorData
        .filter((d) => !d.sector)
        .forEach((d) => console.warn("No sector for", d.major));

      scX.domain([0, d3.max(majorData, (d) => d.unemp) * 1.1]).nice();
      scY.domain([0, d3.max(majorData, (d) => d.underemp) * 1.1]).nice();
      scR.domain(d3.extent(majorData, (d) => d.early));

      drawScatterAxes();
      drawScatterRefs();
      drawScatterDots();
      setupSectorFilter();
      updatePinned();
      initBestFit();
    })
    .catch((error) => console.error("Error loading majors:", error));
}

function drawScatterAxes() {
  scSvg.select(".x-axis").call(
    d3
      .axisBottom(scX)
      .ticks(8)
      .tickFormat((d) => d + "%"),
  );
  scSvg.select(".y-axis").call(
    d3
      .axisLeft(scY)
      .ticks(6)
      .tickFormat((d) => d + "%"),
  );
  scSvg
    .select(".grid")
    .call(d3.axisLeft(scY).ticks(6).tickSize(-scW).tickFormat(""));
}

// dashed lines for the all-majors average
function drawScatterRefs() {
  const g = scSvg.select(".refs");
  g.append("line")
    .attr("class", "ref")
    .attr("x1", scX(majorOverall.unemp))
    .attr("x2", scX(majorOverall.unemp))
    .attr("y1", 0)
    .attr("y2", scH);
  g.append("line")
    .attr("class", "ref")
    .attr("x1", 0)
    .attr("x2", scW)
    .attr("y1", scY(majorOverall.underemp))
    .attr("y2", scY(majorOverall.underemp));
  g.append("text")
    .attr("class", "ref-label")
    .attr("x", scX(majorOverall.unemp) + 4)
    .attr("y", 10)
    .text("All majors: " + majorOverall.unemp + "%");
  g.append("text")
    .attr("class", "ref-label")
    .attr("x", scW)
    .attr("y", scY(majorOverall.underemp) - 5)
    .attr("text-anchor", "end")
    .text("All majors: " + majorOverall.underemp + "%");
}

function drawScatterDots() {
  scSvg
    .select(".dots")
    .selectAll("circle")
    .data(
      [...majorData].sort((a, b) => b.early - a.early),
      (d) => d.major,
    ) // big first so small sit on top
    .join("circle")
    .attr("class", "dot")
    .attr("cx", (d) => scX(d.unemp))
    .attr("cy", (d) => scY(d.underemp))
    .attr("r", (d) => scR(d.early))
    .attr("fill", (d) => sectorColor(d.sector))
    .on("mousemove", (event, d) => {
      d3.select("#tooltip")
        .style("display", "block")
        .html(
          `<strong>${d.major}</strong><br/>${d.sector}<br/>` +
            `Unemployment: ${d.unemp.toFixed(1)}%<br/>Underemployment: ${d.underemp.toFixed(1)}%<br/>` +
            `Early-career wage: $${d3.format(",")(d.early)}`,
        )
        .style("left", event.pageX + 20 + "px")
        .style("top", event.pageY - 28 + "px");
    })
    .on("mouseout", () => d3.select("#tooltip").style("display", "none"))
    .on("click", (event, d) => {
      pinnedMajors.has(d.major)
        ? pinnedMajors.delete(d.major)
        : pinnedMajors.add(d.major);
      updatePinned();
    });
  restyleDots();
}

function setupSectorFilter() {
  d3.select("#sectorToggle")
    .selectAll("label")
    .data(sectorNames, (d) => d)
    .join("label")
    .html(
      (d) => `<input type="checkbox" checked>
                    <span class="dot" style="background:${sectorColor(d)}"></span>${d}`,
    )
    .select("input")
    .on("change", function (event, d) {
      this.checked ? activeSectors.add(d) : activeSectors.delete(d);
      restyleDots();
    });
}

// fade filtered-out sectors, outline pinned dots
function restyleDots() {
  const dots = scSvg.select(".dots").selectAll("circle");
  dots
    .transition()
    .duration(300)
    .attr("opacity", (d) => (activeSectors.has(d.sector) ? 0.8 : 0.06))
    .attr("stroke", (d) => (pinnedMajors.has(d.major) ? "#fff" : "none"))
    .attr("stroke-width", (d) => (pinnedMajors.has(d.major) ? 2.5 : 0));
  dots.style("pointer-events", (d) =>
    activeSectors.has(d.sector) ? "all" : "none",
  );
}

function updatePinned() {
  const pins = majorData.filter((d) => pinnedMajors.has(d.major));

  scSvg
    .select(".pin-labels")
    .selectAll("text")
    .data(pins, (d) => d.major)
    .join("text")
    .attr("class", "pin-label")
    .attr("x", (d) => scX(d.unemp) + scR(d.early) + 4)
    .attr("y", (d) => scY(d.underemp) + 4)
    .text((d) => d.major);

  d3.select("#pinnedList")
    .selectAll("span.chip")
    .data(pins, (d) => d.major)
    .join("span")
    .attr("class", "chip")
    .style("border-color", (d) => sectorColor(d.sector))
    .text((d) => d.major + " ✕")
    .on("click", (event, d) => {
      pinnedMajors.delete(d.major);
      updatePinned();
    });

  restyleDots();

  // hook for the star plot: listen for 'pinchange' to redraw it
  window.dispatchEvent(new CustomEvent("pinchange", { detail: pins }));
}

/* ============================================================
   PART 2b: Star plot of pinned majors
   ============================================================ */

const starW = 640,
  starH = 520,
  starR = 170;
const starAxes = [
  { key: "unemp", label: "Unemployment", fmt: (v) => v.toFixed(1) + "%" },
  { key: "underemp", label: "Underemployment", fmt: (v) => v.toFixed(1) + "%" },
  {
    key: "early",
    label: "Early-career wage",
    fmt: (v) => "$" + d3.format(",")(v),
  },
  { key: "mid", label: "Mid-career wage", fmt: (v) => "$" + d3.format(",")(v) },
  { key: "grad", label: "Graduate degree", fmt: (v) => v.toFixed(1) + "%" },
];
const starAngle = (i) => (i * 2 * Math.PI) / starAxes.length; // 0 = 12 o'clock, clockwise
let starSvg,
  starScale = {};

function initStarPlot() {
  starSvg = d3
    .select("#starPlot")
    .append("svg")
    .attr("viewBox", `0 0 ${starW} ${starH}`)
    .append("g")
    .attr("transform", `translate(${starW / 2},${starH / 2 + 10})`);

  starSvg.append("g").attr("class", "star-rings");
  starSvg.append("g").attr("class", "star-axes");
  starSvg.append("g").attr("class", "star-ref");
  starSvg.append("g").attr("class", "star-shapes");
  starSvg.append("g").attr("class", "star-verts");
  starSvg.append("g").attr("class", "star-labels");
  starSvg.append("g").attr("class", "star-legend");
  starSvg
    .append("text")
    .attr("class", "star-empty")
    .attr("text-anchor", "middle")
    .text("Pin a major in the scatterplot to see it here");

  window.addEventListener("pinchange", (e) => drawStar(e.detail));
}

// builds scales and the static rings/axes/labels the first time data is available
function buildStarFrame() {
  starAxes.forEach((a) => {
    starScale[a.key] = d3
      .scaleLinear()
      .domain([0, d3.max(majorData, (d) => d[a.key])])
      .range([0, starR]);
  });

  const ring = d3
    .lineRadial()
    .curve(d3.curveLinearClosed)
    .angle((d, i) => starAngle(i));
  starSvg
    .select(".star-rings")
    .selectAll("path")
    .data([0.25, 0.5, 0.75, 1])
    .join("path")
    .attr("class", "star-ring")
    .attr("d", (f) => ring(starAxes.map(() => f * starR)));

  starSvg
    .select(".star-axes")
    .selectAll("line")
    .data(starAxes)
    .join("line")
    .attr("class", "star-axis")
    .attr("x1", 0)
    .attr("y1", 0)
    .attr("x2", (d, i) => starR * Math.sin(starAngle(i)))
    .attr("y2", (d, i) => -starR * Math.cos(starAngle(i)));

  const labelPos = (i, pad) => [
    (starR + pad) * Math.sin(starAngle(i)),
    -(starR + pad) * Math.cos(starAngle(i)),
  ];
  const anchor = (i) => {
    const s = Math.sin(starAngle(i));
    return Math.abs(s) < 0.1 ? "middle" : s > 0 ? "start" : "end";
  };
  const g = starSvg.select(".star-labels");
  g.selectAll("text.star-label")
    .data(starAxes)
    .join("text")
    .attr("class", "star-label")
    .attr("x", (d, i) => labelPos(i, 14)[0])
    .attr(
      "y",
      (d, i) => labelPos(i, 14)[1] + (Math.cos(starAngle(i)) > 0.1 ? -4 : 4),
    )
    .attr("text-anchor", (d, i) => anchor(i))
    .text((d) => d.label);
  // the value at the outer ring, so the scale is readable
  g.selectAll("text.star-max")
    .data(starAxes)
    .join("text")
    .attr("class", "star-max")
    .attr("x", (d, i) => labelPos(i, 14)[0])
    .attr(
      "y",
      (d, i) => labelPos(i, 14)[1] + (Math.cos(starAngle(i)) > 0.1 ? -18 : 18),
    )
    .attr("text-anchor", (d, i) => anchor(i))
    .text((d) => "max " + d.fmt(starScale[d.key].domain()[1]));
}

function starPath(d) {
  return d3
    .lineRadial()
    .curve(d3.curveLinearClosed)
    .angle((a, i) => starAngle(i))
    .radius((a) => starScale[a.key](d[a.key]))(starAxes);
}

function highlightStar(major) {
  const shapes = starSvg.select(".star-shapes");
  shapes.classed("dim", major !== null);
  shapes.selectAll("path").classed("hot", (d) => d.major === major);
}

function drawStar(pins) {
  if (!majorData.length) return;
  if (!starScale.unemp) buildStarFrame();

  starSvg.select(".star-empty").style("display", pins.length ? "none" : null);

  // dashed all-majors reference polygon
  starSvg
    .select(".star-ref")
    .selectAll("path")
    .data([majorOverall])
    .join("path")
    .attr("class", "star-refshape")
    .attr("d", starPath);

  // one polygon per pinned major
  starSvg
    .select(".star-shapes")
    .selectAll("path")
    .data(pins, (d) => d.major)
    .join("path")
    .classed("star-shape", true)
    .attr("d", starPath)
    .attr("fill", (d) => sectorColor(d.sector))
    .attr("stroke", (d) => sectorColor(d.sector))
    .on("mouseenter", (event, d) => highlightStar(d.major))
    .on("mouseleave", () => highlightStar(null));
  // vertex dots with exact values on hover
  const verts = pins.flatMap((d) => starAxes.map((a, i) => ({ d, a, i })));
  starSvg
    .select(".star-verts")
    .selectAll("circle")
    .data(verts, (v) => v.d.major + v.a.key)
    .join("circle")
    .attr("class", "star-vert")
    .attr("r", 3.5)
    .attr("fill", (v) => sectorColor(v.d.sector))
    .attr(
      "cx",
      (v) => starScale[v.a.key](v.d[v.a.key]) * Math.sin(starAngle(v.i)),
    )
    .attr(
      "cy",
      (v) => -starScale[v.a.key](v.d[v.a.key]) * Math.cos(starAngle(v.i)),
    )
    .on("mousemove", (event, v) => {
      d3.select("#tooltip")
        .style("display", "block")
        .html(
          `<strong>${v.d.major}</strong><br/>${v.a.label}: ${v.a.fmt(v.d[v.a.key])}`,
        )
        .style("left", event.pageX + 20 + "px")
        .style("top", event.pageY - 28 + "px");
    })
    .on("mouseenter", (event, v) => highlightStar(v.d.major))
    .on("mouseout", () => {
      d3.select("#tooltip").style("display", "none");
      highlightStar(null);
    });

  // legend, top-left
  const legend = starSvg
    .select(".star-legend")
    .attr("transform", `translate(${-starW / 2 + 20},${-starH / 2 + 10})`);
  const rows = [{ major: "All majors", ref: true }, ...pins];
  const row = legend
    .selectAll("g.legend-row")
    .data(rows, (d) => d.major)
    .join((enter) => {
      const g = enter.append("g").attr("class", "legend-row");
      g.append("rect").attr("width", 10).attr("height", 10).attr("y", -9);
      g.append("text").attr("x", 16);
      return g;
    })
    .attr("transform", (d, i) => `translate(0,${i * 18})`);
  row
    .select("rect")
    .attr("fill", (d) => (d.ref ? "none" : sectorColor(d.sector)))
    .attr("stroke", (d) => (d.ref ? "#c3c7dc" : "none"))
    .attr("stroke-dasharray", (d) => (d.ref ? "3 2" : null));
  row.select("text").text((d) => d.major);
}

const fitFactors = [
  {
    key: "unemp",
    label: "Low unemployment",
    reverse: true,
  },
  {
    key: "underemp",
    label: "Low underemployment",
    reverse: true,
  },
  {
    key: "early",
    label: "High early-career wage",
    reverse: false,
  },
  {
    key: "mid",
    label: "High mid-career wage",
    reverse: false,
  },
  {
    key: "grad",
    label: "High graduate-degree share",
    reverse: false,
  },
];

const fitWeights = {
  unemp: 50,
  underemp: 50,
  early: 50,
  mid: 50,
  grad: 50,
};

const fitMargin = {
  top: 35,
  right: 65,
  bottom: 40,
  left: 290,
};

const fitWidth = 960 - fitMargin.left - fitMargin.right;
const fitRowHeight = 38;

let fitSvg;
let fitChart;
let fitScales = {};
let fitData = [];
let fitCount = 10;

function initBestFit() {
  fitData = majorData.filter((d) =>
    fitFactors.every((f) => Number.isFinite(d[f.key])),
  );

  fitFactors.forEach((f) => {
    const extent = d3.extent(fitData, (d) => d[f.key]);

    fitScales[f.key] = d3
      .scaleLinear()
      .domain(extent)
      .range(f.reverse ? [100, 0] : [0, 100])
      .clamp(true);
  });

  fitSvg = d3
    .select("#fitRanking")
    .append("svg")
    .attr("width", "100%")
    .attr("role", "img")
    .attr("aria-label", "Ranked major match scores");

  fitChart = fitSvg
    .append("g")
    .attr("transform", `translate(${fitMargin.left},${fitMargin.top})`);

  fitChart.append("g").attr("class", "fit-grid");
  fitChart.append("g").attr("class", "fit-rows");
  fitChart.append("g").attr("class", "fit-axis");

  setupFitControls();
  updateFitRanking();
}

function setupFitControls() {
  const controls = d3
    .select("#fitControls")
    .selectAll(".fit-control")
    .data(fitFactors)
    .join("div")
    .attr("class", "fit-control");

  const headers = controls.append("div").attr("class", "fit-control-header");

  headers
    .append("label")
    .attr("for", (d) => `fit-${d.key}`)
    .text((d) => d.label);

  headers
    .append("span")
    .attr("class", "fit-weight-value")
    .attr("id", (d) => `fit-value-${d.key}`)
    .text((d) => fitWeights[d.key]);

  controls
    .append("input")
    .attr("type", "range")
    .attr("id", (d) => `fit-${d.key}`)
    .attr("min", 0)
    .attr("max", 100)
    .attr("step", 1)
    .property("value", (d) => fitWeights[d.key])
    .on("input", function (event, d) {
      fitWeights[d.key] = +this.value;

      d3.select(`#fit-value-${d.key}`).text(this.value);

      updateFitRanking();
    });

  const endpoints = controls.append("div").attr("class", "fit-endpoints");

  endpoints.append("span").text("Not important");
  endpoints.append("span").text("Very important");

  d3.select("#fitCount").on("change", function () {
    fitCount = this.value === "all" ? fitData.length : +this.value;

    updateFitRanking();
  });
  d3.select("#resetWeights").on("click", function () {
    fitFactors.forEach((f) => {
      fitWeights[f.key] = 50;

      d3.select(`#fit-${f.key}`).property("value", 50);

      d3.select(`#fit-value-${f.key}`).text(50);
    });

    updateFitRanking();
  });
}

function calculateFitScore(major) {
  const totalWeight = d3.sum(fitFactors, (f) => fitWeights[f.key]);

  if (totalWeight === 0) return 0;

  const weightedScore = d3.sum(fitFactors, (f) => {
    const normalizedScore = fitScales[f.key](major[f.key]);

    return normalizedScore * fitWeights[f.key];
  });

  return weightedScore / totalWeight;
}

function updateFitRanking() {
  const totalWeight = d3.sum(fitFactors, (f) => fitWeights[f.key]);
  const rankedMajors = fitData
    .map((d) => ({
      ...d,
      score: calculateFitScore(d),
    }))
    .sort(
      (a, b) =>
        d3.descending(a.score, b.score) || d3.ascending(a.major, b.major),
    )
    .slice(0, fitCount);
  const displayedMajors = totalWeight === 0 ? [] : rankedMajors;

  const fitHeight = Math.max(displayedMajors.length * fitRowHeight, 40);

  fitSvg.attr(
    "viewBox",
    `0 0 960 ${fitHeight + fitMargin.top + fitMargin.bottom}`,
  );

  const fitX = d3.scaleLinear().domain([0, 100]).range([0, fitWidth]);

  const fitY = d3
    .scaleBand()
    .domain(displayedMajors.map((d) => d.major))
    .range([0, fitHeight])
    .padding(0.25);
  fitChart
    .select(".fit-axis")
    .call(
      d3
        .axisTop(fitX)
        .tickValues([0, 25, 50, 75, 100])
        .tickSize(0)
        .tickPadding(10),
    );

  fitChart
    .select(".fit-grid")
    .call(
      d3
        .axisTop(fitX)
        .tickValues([0, 25, 50, 75, 100])
        .tickSize(-fitHeight)
        .tickFormat(""),
    );

  const rows = fitChart
    .select(".fit-rows")
    .selectAll("g.fit-row")
    .data(displayedMajors, (d) => d.major)
    .join(
      (enter) => {
        const row = enter
          .append("g")
          .attr("class", "fit-row")
          .attr("transform", (d) => `translate(0,${fitY(d.major)})`)
          .attr("opacity", 0);

        // Background track
        row
          .append("rect")
          .attr("class", "fit-track")
          .attr("width", fitWidth)
          .attr("rx", 7);

        // Colored score bar
        row
          .append("rect")
          .attr("class", "fit-bar")
          .attr("width", 0)
          .attr("rx", 7);

        // Major name
        row
          .append("text")
          .attr("class", "fit-major-label")
          .attr("x", -12)
          .attr("text-anchor", "end")
          .attr("dominant-baseline", "middle");

        // Match score
        row
          .append("text")
          .attr("class", "fit-score-label")
          .attr("dominant-baseline", "middle");

        return row;
      },

      (update) => update,

      (exit) => exit.transition().duration(200).attr("opacity", 0).remove(),
    );
  rows
    .transition()
    .duration(400)
    .attr("opacity", 1)
    .attr("transform", (d) => `translate(0,${fitY(d.major)})`);

  rows.select(".fit-track").attr("height", fitY.bandwidth());

  rows
    .select(".fit-bar")
    .attr("height", fitY.bandwidth())
    .attr("fill", (d) => (d.sector ? sectorColor(d.sector) : "#c3c7dc"))
    .transition()
    .duration(400)
    .attr("width", (d) => fitX(d.score));

  rows
    .select(".fit-major-label")
    .attr("y", fitY.bandwidth() / 2)
    .text((d) => d.major);

  rows
    .select(".fit-score-label")
    .attr("y", fitY.bandwidth() / 2)
    .text((d) => d.score.toFixed(1))
    .transition()
    .duration(400)
    .attr("x", (d) => fitX(d.score) + 8);

  rows
    .on("mousemove", function (event, d) {
      d3.select("#tooltip")
        .style("display", "block")
        .html(
          `
                <strong>${d.major}</strong><br/>
                ${d.sector || "Other"}<br/><br/>

                Match score: ${d.score.toFixed(1)}/100<br/>
                Unemployment: ${d.unemp.toFixed(1)}%<br/>
                Underemployment: ${d.underemp.toFixed(1)}%<br/>
                Early-career wage: $${d3.format(",")(d.early)}<br/>
                Mid-career wage: $${d3.format(",")(d.mid)}<br/>
                Graduate degree: ${d.grad.toFixed(1)}%
            `,
        )
        .style("left", event.pageX + 20 + "px")
        .style("top", event.pageY - 28 + "px");
    })
    .on("mouseout", function () {
      d3.select("#tooltip").style("display", "none");
    });

  if (totalWeight === 0) {
    d3.select("#fitSummary").text(
      "Increase at least one weight to rank the majors.",
    );
  } else if (rankedMajors.length > 0) {
    const best = rankedMajors[0];

    d3.select("#fitSummary").text(
      `Your best match is ${best.major} ` +
        `with a score of ${best.score.toFixed(1)} out of 100.`,
    );
  } else {
    d3.select("#fitSummary").text("No complete major data is available.");
  }
}

window.addEventListener("load", () => {
  init();
  initScatter();
  initStarPlot();
  buildSectorKey();
});
