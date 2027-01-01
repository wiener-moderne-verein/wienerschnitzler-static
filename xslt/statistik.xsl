<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet xmlns="http://www.w3.org/1999/xhtml"
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:tei="http://www.tei-c.org/ns/1.0"
    xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:local="http://dse-static.foo.bar"
    version="2.0" exclude-result-prefixes="xsl tei xs local">
    <xsl:import href="./partials/shared.xsl"/>
    <xsl:import href="./partials/html_navbar.xsl"/>
    <xsl:import href="./partials/html_head.xsl"/>
    <xsl:import href="./partials/html_footer.xsl"/>
    <xsl:output encoding="UTF-8" media-type="text/html" method="xhtml" version="1.0" indent="yes"
        omit-xml-declaration="yes"/>

    <xsl:template match="/">
        <html class="h-100">
            <xsl:attribute name="lang">
                <xsl:value-of select="$language"/>
            </xsl:attribute>
            <head>
                <meta charset="UTF-8"/>
                <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
                <xsl:variable name="doc_title" select="local:translate('statistik.title')"/>
                <xsl:variable name="doc_description" select="local:translate('statistik.meta_description')"/>
                <xsl:call-template name="html_head">
                    <xsl:with-param name="html_title" select="$doc_title"/>
                    <xsl:with-param name="page_description" select="$doc_description"/>
                    <xsl:with-param name="page_url" select="concat($base_url, '/', local:get-url('statistik'))"/>
                </xsl:call-template>
            </head>
            <body class="h-100">
                <xsl:call-template name="nav_bar"/>
                <main class="w-100">
                    <div class="container my-4" id="main-content">
                        <h1><xsl:value-of select="local:translate('statistik.heading')"/></h1>
                        <p class="lead"><xsl:value-of select="local:translate('statistik.intro')"/></p>
                        <p><xsl:value-of select="local:translate('statistik.caveat')"/></p>

                        <div id="stats-loading" class="text-center my-5">
                            <div class="spinner-border" role="status"/>
                            <p class="mt-2"><xsl:value-of select="local:translate('statistik.loading')"/></p>
                        </div>

                        <div id="stats-content" style="display: none;">
                            <!-- Zahlen auf einen Blick -->
                            <dl id="stats-facts" class="stat-facts"/>
                            <!-- Aufenthaltstage pro Jahr -->
                            <div class="card stat-card">
                                <div class="card-header">
                                    <h2><xsl:value-of select="local:translate('statistik.years.heading')"/></h2>
                                </div>
                                <div class="card-body">
                                    <p class="text-muted"><xsl:value-of select="local:translate('statistik.years.description')"/></p>
                                    <div class="chart-wrapper" style="height: 420px;">
                                        <canvas id="chart-years"/>
                                    </div>
                                </div>
                            </div>

                            <!-- Gewohnheiten im Wandel -->
                            <div class="card stat-card">
                                <div class="card-header">
                                    <h2><xsl:value-of select="local:translate('statistik.habits.heading')"/></h2>
                                </div>
                                <div class="card-body">
                                    <p class="text-muted"><xsl:value-of select="local:translate('statistik.habits.description')"/></p>
                                    <div class="stat-multiples">
                                        <div>
                                            <h3 class="h6"><xsl:value-of select="local:translate('statistik.habits.coffee')"/></h3>
                                            <div class="chart-wrapper" style="height: 200px;">
                                                <canvas id="chart-habit-coffee" role="img" aria-label="{local:translate('statistik.habits.coffee')}"/>
                                            </div>
                                        </div>
                                        <div>
                                            <h3 class="h6"><xsl:value-of select="local:translate('statistik.habits.restaurant')"/></h3>
                                            <div class="chart-wrapper" style="height: 200px;">
                                                <canvas id="chart-habit-restaurant" role="img" aria-label="{local:translate('statistik.habits.restaurant')}"/>
                                            </div>
                                        </div>
                                        <div>
                                            <h3 class="h6"><xsl:value-of select="local:translate('statistik.habits.theatre')"/></h3>
                                            <div class="chart-wrapper" style="height: 200px;">
                                                <canvas id="chart-habit-theatre" role="img" aria-label="{local:translate('statistik.habits.theatre')}"/>
                                            </div>
                                        </div>
                                        <div>
                                            <h3 class="h6"><xsl:value-of select="local:translate('statistik.habits.concert')"/></h3>
                                            <div class="chart-wrapper" style="height: 200px;">
                                                <canvas id="chart-habit-concert" role="img" aria-label="{local:translate('statistik.habits.concert')}"/>
                                            </div>
                                        </div>
                                        <div>
                                            <h3 class="h6"><xsl:value-of select="local:translate('statistik.habits.panorama')"/></h3>
                                            <div class="chart-wrapper" style="height: 200px;">
                                                <canvas id="chart-habit-panorama" role="img" aria-label="{local:translate('statistik.habits.panorama')}"/>
                                            </div>
                                        </div>
                                        <div>
                                            <h3 class="h6"><xsl:value-of select="local:translate('statistik.habits.cinema')"/></h3>
                                            <div class="chart-wrapper" style="height: 200px;">
                                                <canvas id="chart-habit-cinema" role="img" aria-label="{local:translate('statistik.habits.cinema')}"/>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <!-- Jahreslauf -->
                            <div class="card stat-card">
                                <div class="card-header">
                                    <h2><xsl:value-of select="local:translate('statistik.season.heading')"/></h2>
                                </div>
                                <div class="card-body">
                                    <p class="text-muted"><xsl:value-of select="local:translate('statistik.season.description')"/></p>
                                    <div class="chart-wrapper" style="height: 300px;">
                                        <canvas id="chart-season" role="img" aria-label="{local:translate('statistik.season.heading')}"/>
                                    </div>
                                </div>
                            </div>
                            <!-- Abwesenheiten -->
                            <div class="card stat-card">
                                <div class="card-header">
                                    <h2><xsl:value-of select="local:translate('statistik.trips.heading')"/></h2>
                                </div>
                                <div class="card-body">
                                    <p class="text-muted"><xsl:value-of select="local:translate('statistik.trips.description')"/></p>
                                    <div class="btn-group mb-3" role="group" aria-label="{local:translate('statistik.trips.heading')}">
                                        <button type="button" id="trips-mode-longest" class="btn btn-primary btn-sm">
                                            <xsl:value-of select="local:translate('statistik.trips.mode_longest')"/>
                                        </button>
                                        <button type="button" id="trips-mode-all" class="btn btn-outline-primary btn-sm">
                                            <xsl:value-of select="local:translate('statistik.trips.mode_all')"/>
                                        </button>
                                    </div>
                                    <div class="stat-trips" tabindex="0" role="region" aria-label="{local:translate('statistik.trips.heading')}">
                                        <table id="trips" class="table table-sm">
                                            <thead>
                                                <tr>
                                                    <th scope="col"><xsl:value-of select="local:translate('statistik.trips.period')"/></th>
                                                    <th scope="col"><xsl:value-of select="local:translate('statistik.trips.days')"/></th>
                                                    <th scope="col"><xsl:value-of select="local:translate('statistik.trips.places')"/></th>
                                                </tr>
                                            </thead>
                                            <tbody/>
                                        </table>
                                    </div>
                                </div>
                            </div>
                            <!-- Meistbesuchte Orte -->
                            <div class="card stat-card">
                                <div class="card-header">
                                    <h2><xsl:value-of select="local:translate('statistik.places.heading')"/></h2>
                                </div>
                                <div class="card-body">
                                    <p class="text-muted"><xsl:value-of select="local:translate('statistik.places.description')"/></p>
                                    <div class="btn-group mb-3" role="group">
                                        <xsl:attribute name="aria-label">
                                            <xsl:value-of select="local:translate('statistik.places.heading')"/>
                                        </xsl:attribute>
                                        <button type="button" id="places-mode-detail" class="btn btn-primary btn-sm">
                                            <xsl:value-of select="local:translate('statistik.places.mode_detail')"/>
                                        </button>
                                        <button type="button" id="places-mode-settlement" class="btn btn-outline-primary btn-sm">
                                            <xsl:value-of select="local:translate('statistik.places.mode_settlement')"/>
                                        </button>
                                    </div>
                                    <div class="chart-wrapper" style="height: 600px;">
                                        <canvas id="chart-places"/>
                                    </div>
                                </div>
                            </div>

                        </div>
                    </div>
                </main>

                <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"></script>
                <script type="module" src="./js/statistik.js"></script>

                <xsl:call-template name="html_footer"/>
            </body>
        </html>
    </xsl:template>
</xsl:stylesheet>
