<?xml version="1.0" encoding="UTF-8"?>
<!-- Übersicht der Spaziergänge und je Spaziergang eine Seite; Inhalt in spaziergaenge.xml.
     Noch nicht veröffentlicht: Die Seiten sind nur über ihre Adresse erreichbar (kein Menüpunkt,
     keine Kachel auf der Startseite, nicht in der Sitemap, noindex). -->
<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
    xmlns:tei="http://www.tei-c.org/ns/1.0" xmlns:xs="http://www.w3.org/2001/XMLSchema"
    xmlns:math="http://www.w3.org/2005/xpath-functions/math"
    xmlns:local="http://dse-static.foo.bar" version="2.0"
    exclude-result-prefixes="xsl tei xs math local">
    <xsl:import href="./partials/shared.xsl"/>
    <xsl:import href="./partials/html_navbar.xsl"/>
    <xsl:import href="./partials/html_head.xsl"/>
    <xsl:import href="./partials/html_footer.xsl"/>
    <xsl:output encoding="UTF-8" media-type="text/html" method="html" version="5.0" indent="yes"
        omit-xml-declaration="yes"/>

    <xsl:variable name="listplace" select="document('../data/indices/listplace.xml')"/>
    <xsl:variable name="distinctPlaces"
        select="document('../data/editions/xml/wienerschnitzler_distinctPlaces.xml')"/>
    <xsl:key name="place-by-id" match="tei:place" use="@xml:id"/>

    <!-- Text in der Sprache der Seite; Elemente ohne xml:lang gelten für beide Sprachen -->
    <xsl:function name="local:text" as="xs:string">
        <xsl:param name="candidates" as="element()*"/>
        <xsl:sequence select="normalize-space($candidates[not(@xml:lang) or @xml:lang = $language][1])"/>
    </xsl:function>

    <!-- Entfernung in Metern, auf 50 m gerundet -->
    <xsl:function name="local:distance" as="xs:double">
        <xsl:param name="from" as="element()"/>
        <xsl:param name="to" as="element()"/>
        <xsl:variable name="metres-per-degree" select="111195"/>
        <xsl:variable name="y" select="(number($to/@lat) - number($from/@lat)) * $metres-per-degree"/>
        <xsl:variable name="x" select="(number($to/@lng) - number($from/@lng)) * $metres-per-degree
            * math:cos(number($from/@lat) * math:pi() div 180)"/>
        <xsl:sequence select="math:sqrt($x * $x + $y * $y)"/>
    </xsl:function>
    <xsl:function name="local:format-distance" as="xs:string">
        <xsl:param name="metres" as="xs:double"/>
        <xsl:variable name="km" select="format-number($metres div 1000, '0.0')"/>
        <xsl:sequence select="
                if ($metres ge 1000) then concat(if ($language = 'de') then replace($km, '\.', ',') else $km, ' km')
                else concat(max((1, round($metres div 50))) * 50, ' m')"/>
    </xsl:function>

    <!-- Tagesangabe; die deutschen Namen stehen in den Daten -->
    <xsl:function name="local:format-event" as="xs:string">
        <xsl:param name="event" as="element()"/>
        <xsl:sequence select="
                if ($language = 'en') then format-date(xs:date($event/@when), '[D] [MNn] [Y]', 'en', (), ())
                else replace(replace($event/tei:eventName, '^[^,]+,\s*', ''), 'Januar', 'Jänner')"/>
    </xsl:function>

    <!-- Die Stationen eines Spaziergangs, ergänzt um Angaben aus den Projektdaten -->
    <xsl:template name="resolve-stops" as="element(stop)*">
        <xsl:param name="walk" as="element()"/>
        <xsl:for-each select="$walk/stop">
            <xsl:variable name="ids" select="tokenize(normalize-space(@place), ' ')"/>
            <xsl:variable name="place" select="key('place-by-id', $ids[1], $listplace)[1]"/>
            <xsl:variable name="geo" select="
                    for $part in tokenize(normalize-space($place/tei:location[@type = 'coords'][1]/tei:geo[1]), ' ')
                    return replace($part, ',', '.')"/>
            <xsl:choose>
                <xsl:when test="count($geo) = 2">
                    <stop id="{$ids[1]}" lat="{$geo[1]}" lng="{$geo[2]}" day="{@day}" diary="{not(@diary = 'no')}"
                        name="{if (name) then local:text(name) else normalize-space($place/tei:placeName[1])}">
                        <text><xsl:value-of select="local:text(text)"/></text>
                        <xsl:for-each-group select="for $id in $ids return key('place-by-id', $id, $distinctPlaces)[1]/tei:listEvent/tei:event"
                            group-by="@when">
                            <xsl:sort select="current-grouping-key()"/>
                            <xsl:copy-of select="."/>
                        </xsl:for-each-group>
                    </stop>
                </xsl:when>
                <xsl:otherwise>
                    <xsl:message select="concat('Spaziergang ', $walk/@id, ': ', $ids[1], ' fehlt in listplace.xml, Station ausgelassen')"/>
                </xsl:otherwise>
            </xsl:choose>
        </xsl:for-each>
    </xsl:template>

    <!-- "8 Stationen · 2,1 km" -->
    <xsl:template name="walk-facts">
        <xsl:param name="stops" as="element(stop)*"/>
        <xsl:value-of select="concat(count($stops), ' ', local:translate('walks.stops'), ' · ',
            local:format-distance(sum(for $i in 2 to count($stops) return local:distance($stops[$i - 1], $stops[$i]))))"/>
    </xsl:template>

    <xsl:template match="/walks">
        <html class="h-100" lang="{$language}">
            <head>
                <xsl:call-template name="html_head">
                    <xsl:with-param name="html_title" select="concat(local:translate('walks.title'), ' | Wiener Schnitzler')"/>
                    <xsl:with-param name="page_description" select="local:translate('walks.meta_description')"/>
                    <xsl:with-param name="page_url" select="concat($base_url, '/', local:get-url('spaziergaenge'))"/>
                    <xsl:with-param name="robots" select="'noindex'"/>
                </xsl:call-template>
            </head>
            <body>
                <xsl:call-template name="nav_bar"/>
                <main class="container my-4" id="main-content">
                    <h1><xsl:value-of select="local:translate('walks.title')"/></h1>
                    <p class="lead"><xsl:value-of select="local:translate('walks.intro')"/></p>
                    <ul class="walk-list">
                        <xsl:for-each select="walk">
                            <xsl:variable name="stops" as="element(stop)*">
                                <xsl:call-template name="resolve-stops">
                                    <xsl:with-param name="walk" select="."/>
                                </xsl:call-template>
                            </xsl:variable>
                            <li>
                                <h2 class="h4">
                                    <a href="{local:get-url(concat('spaziergang-', @id))}">
                                        <xsl:value-of select="local:text(title)"/>
                                    </a>
                                </h2>
                                <p class="walk-facts">
                                    <xsl:call-template name="walk-facts">
                                        <xsl:with-param name="stops" select="$stops"/>
                                    </xsl:call-template>
                                </p>
                                <p><xsl:value-of select="local:text(intro)"/></p>
                                <p class="walk-route">
                                    <xsl:value-of select="$stops/@name" separator=" → "/>
                                </p>
                            </li>
                        </xsl:for-each>
                    </ul>
                </main>
                <xsl:call-template name="html_footer"/>
            </body>
        </html>
        <xsl:apply-templates select="walk"/>
    </xsl:template>

    <xsl:template match="walk">
        <xsl:variable name="filename" select="local:get-url(concat('spaziergang-', @id))"/>
        <xsl:variable name="stops" as="element(stop)*">
            <xsl:call-template name="resolve-stops">
                <xsl:with-param name="walk" select="."/>
            </xsl:call-template>
        </xsl:variable>
        <xsl:result-document href="{$filename}">
            <html class="h-100" lang="{$language}">
                <head>
                    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
                    <xsl:call-template name="html_head">
                        <xsl:with-param name="html_title" select="concat(local:text(title), ' | Wiener Schnitzler')"/>
                        <xsl:with-param name="page_description" select="local:text(intro)"/>
                        <xsl:with-param name="page_url" select="concat($base_url, '/', $filename)"/>
                        <xsl:with-param name="robots" select="'noindex'"/>
                    </xsl:call-template>
                </head>
                <body>
                    <xsl:call-template name="nav_bar"/>
                    <main class="container-fluid my-4" id="main-content">
                        <h1><xsl:value-of select="local:text(title)"/></h1>
                        <div class="walk-intro">
                            <p class="mb-1"><xsl:value-of select="local:text(intro)"/></p>
                            <p class="walk-facts">
                                <xsl:call-template name="walk-facts">
                                    <xsl:with-param name="stops" select="$stops"/>
                                </xsl:call-template>
                                <xsl:text> · </xsl:text>
                                <a href="{local:get-url('spaziergaenge')}"><xsl:value-of select="local:translate('walks.all')"/></a>
                            </p>
                        </div>
                        <div class="map-container-wrapper walk">
                            <div id="map-large" role="region" aria-label="{local:translate('walks.map_label')}"> </div>
                            <ol class="walk-stops">
                                <xsl:for-each select="$stops">
                                    <xsl:variable name="position" select="position()"/>
                                    <xsl:apply-templates select=".">
                                        <xsl:with-param name="position" select="$position"/>
                                        <xsl:with-param name="previous" select="$stops[$position - 1]"/>
                                    </xsl:apply-templates>
                                </xsl:for-each>
                            </ol>
                        </div>
                        <p class="walk-notes">
                            <xsl:value-of select="local:translate('walks.distance_note')"/>
                            <xsl:text> </xsl:text>
                            <xsl:value-of select="local:translate('walks.source_note')"/>
                        </p>
                    </main>
                    <xsl:call-template name="html_footer"/>
                    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"/>
                    <script type="module" src="./js/spaziergang.js"/>
                </body>
            </html>
        </xsl:result-document>
    </xsl:template>

    <xsl:template match="stop">
        <xsl:param name="position" as="xs:integer"/>
        <xsl:param name="previous" as="element(stop)?"/>
        <xsl:variable name="events" select="tei:event"/>
        <li class="walk-stop" id="station-{$position}" data-lat="{@lat}" data-lng="{@lng}">
            <xsl:if test="$previous">
                <p class="walk-leg"><xsl:value-of select="local:format-distance(local:distance($previous, .))"/></p>
            </xsl:if>
            <h2 class="h5">
                <span class="walk-number" aria-hidden="true"><xsl:value-of select="$position"/></span>
                <a href="{local:get-url(string(@id))}"><xsl:value-of select="@name"/></a>
            </h2>
            <xsl:if test="exists($events)">
                <p class="walk-facts">
                    <xsl:value-of select="
                            if (count($events) = 1) then local:translate('walks.one_day')
                            else concat(count($events), ' ', local:translate('walks.days'), ', ',
                                local:format-event($events[1]), ' – ', local:format-event($events[last()]))"/>
                </p>
            </xsl:if>
            <p class="mb-2"><xsl:value-of select="text"/></p>
            <p class="walk-links">
                <button type="button" data-show-on-map="" hidden="hidden">
                    <xsl:value-of select="local:translate('walks.show_on_map')"/>
                </button>
                <a href="{local:get-url('tag')}#{@day}"><xsl:value-of select="local:translate('walks.day_map')"/></a>
                <xsl:if test="@diary = 'true'">
                    <a href="https://schnitzler-tagebuch.acdh.oeaw.ac.at/entry__{@day}.html" target="_blank"
                        rel="noopener noreferrer"
                        aria-label="{concat(local:translate('walks.diary'), ', ', @day, ' - ', local:translate('aria.opens_new_window'))}">
                        <xsl:value-of select="local:translate('walks.diary')"/>
                    </a>
                </xsl:if>
            </p>
        </li>
    </xsl:template>
</xsl:stylesheet>
