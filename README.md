# Will Your Major Pay Off?
 
An interactive visualization of unemployment and underemployment among U.S. college graduates
 
**Live demo:** https://mahitaxkamal.github.io/CMSC471AssignmentThree/
 
**Team (Group 27):** Anna Gustafson, Kyra Yip, Mahita Kamalahasan

## About the project

Our project aims to help viewers better understand how their college major can impact their future career. When choosing a major, it can be difficult to visualize what the outcomes may be after graduation. Some graduates may struggle to find work (unemployment) while others find themselves in jobs that don't require the degree they've earned (underemployment). There are many complicated factors to career outcomes and the job market that can make it difficult for prospective students to decide on a direction. Different factors can have surprising correlations and outcomes, with many important trade-offs. We created our visualization to allow viewers to explore the trends in unemployment and underemployment over time, compare different majors based on employment rates, and calculate their best fit major that matches their priorities based on various fields. 

We believe this is important because choosing a major is a big decision for students and everyone has different priorities when it comes to their future career. Having a holistic view of various factors relating their education and the job market can bring clarity to an otherwise potentially overwhelming decision. We hope that our visualization will help students become more knowledgeable on the current job market and make more informed decisions about their education and future careers.

### Exploring Our Visualization
**01 The market new graduates walk into**

A time series (1990-2026) of unemployment or underemployment for recent graduates, all college graduates, all workers, and young workers without a bachelor's degree, with recessions shaded.

Users can toggle between unemployment and underemployment to choose which time series they'd like to explore. They can click on the the different populations to show or hide them in the time series visualization. Users can hover over the time series for exact values at any month. The recession bands are labelled and shaded to provide further insight. The caption below the visualization updates with an insight based on the chosen metric (unemployment or underemployment)

**02 How different majors are doing**

A scatterplot of 73 different majors plotted by unemployment vs underemployment with dot size encoding early-career wage and color encoding field of study category. This is paired with a star plot for comparing pinned majors across the five measures from the 2024 data.

Users can filter the points on the scatterplot by field (checkboxes). Users can hover over any points for details and a tooltip will pop up with the data values. Users can click on a dot to pin or unpin it to the starplot (pinned majors will be lightly outlined and labeled). The dashed lines on the starplot show the all-majors average.

The starplot updates whenever majors are pinned. The dashed polygon shows the all-majors average. Hovering over a shape highlights that major's polygon.  Hovering over a specific vertex will produce a tooltip showing exact values. User's will see a list of pinned majors right above the starplot and can click on the 'X' to remove a certain major from being pinned.

**03 Where's your best fit?**

Sliders that let the user set how much each factor matters to them. The majors are then re-ranked by a weighted average to produce a list of best match majors.

Users can adjust five weight sliders (0 - 100) to set their priorities. They can hit a reset button to return to the default ranking. Users can also choose to display the top 10, top 20, or all majors ranked by their priorities. The scores for each of the majors are listed next to a bar, colored by that majors field. Hovering over a bar will produce a tooltip with the major's full data numbers. The summary line names the user's best match major.

## Running the project
 
No installation is needed. Open the live demo in any modern web browser: https://mahitaxkamal.github.io/CMSC471AssignmentThree/

## Repository Structure
```index.html``` - Page structure and narrative text; each section has a container div that the script fills in

```css/styles.css``` - Styling

```js/script.js``` - All the visualization code (primarily done with D3)

```data/```

  ```unemployment.csv``` - Monthly unemployment rates from Jan 1990 to Sep 2026

  ```underemployment.csv``` - Monthly underemployment rates from Jan 1990 to Sep 2026

  ```outcomes_by_major.csv``` - Outcomes for 73 majors plus an overall row, data from 2024

### Code Overview

Our ```script.js``` file is organized into one block per part of the page. These are some of the main functions for each of our primary visualizations

**Time Series**

Main Functions: ```init```, ```setupSelector```, ```updateAxes```, ```updateVis```, ```addHover```, ```updateCaption```

Load the two time-series CSVs, convert them to long format, and draws one line per population, the recession bands, and the hover tooltip.

**Scatterplot**

Main Functions: ```initScatter```, ```drawScatterAxes```, ```drawScatterDots```, ```setupSectorFilter```, ```restyleDots```, ```updatePinned```

Load data, assign each major to a field, draw the dots, and track filters and pinned majors

**Starplot**

Main Functions: ```initStarPlot```, ```buildStarFrame```, ```drawStar```

Redraw whenever the scatterplot dispatches a 'pinchange' event

**Best fit**

```initBestFit```, ```setupFitControls```, ```calculateFitScore```, ```updateFitRanking```

Normalize the factors to 0-100 across majors and then ranks the majors by weighted average using the slider values

## Data

The data comes from the Federal Reserve Bank of New York’s The Labor Market for Recent College Graduates. The NY Fed builds this dataset primarily from the U.S. Census Bureau and U.S. Bureau of Labor Statistics (USBL). We used three of its datasets: Unemployment rates over time (Census Bureau, USBL Current Population Survey IPUMS), Underemployment rates over time (Census Bureau, USBL IPUMS, Department of Labor O*NET), and Outcomes by major (Census Bureau, IPUMS). The NY Fed time-series rates are seasonally adjusted and smoothed with a three-month moving average and some of the October 2025 values were estimated by the NY Fed because of missing data. In the time series, “recent graduates” are ages 22-27 with at least a bachelor’s degree, “college graduates” are ages 22-65 with at least a bachelor’s, “all workers” are ages 16-65, and “young workers” are ages 22-27 without a bachelor’s. People who are currently enrolled in school are excluded. The recession dates (shaded bands in our visualization) were entered by hand from the officially recognized recessions in the National Bureau of Economic Research’s US Business Cycle Expansions and Contractions.

### Source Links

**Data:** Federal Reserve Bank of New York, The Labor Market for Recent College Graduates (https://www.newyorkfed.org/research/college-labor-market#--:overview)

**Recession Dates:** National Bureau of Economic Research, US Business Cycle Expansions and Contractions (https://www.nber.org/research/data/us-business-cycle-expansions-and-contractions)
