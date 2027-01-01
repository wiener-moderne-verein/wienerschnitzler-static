<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
    xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:tei="http://www.tei-c.org/ns/1.0"
    xmlns:math="http://www.w3.org/2005/xpath-functions/math"
    xmlns:mam="whatever" xmlns:local="http://dse-static.foo.bar" version="2.0" exclude-result-prefixes="xsl tei xs local math">
    <xsl:import href="./shared.xsl"/>
    <xsl:import href="./LOD-idnos.xsl"/>
    <xsl:param name="currentDocumentIds" as="xs:string*"
        select="descendant::tei:body/tei:listPlace/tei:place/@xml:id"/>
    <xsl:param name="distinctPlaces"
        select="document('../data/editions/xml/wienerschnitzler_distinctPlaces.xml')/tei:TEI/tei:text/tei:body/tei:listPlace"
        as="node()"/>
    <xsl:param select="document('../utils/index_days.xml')" name="tb-days"/>
    <xsl:key name="stays-by-place" match="tei:place" use="@xml:id"/>

    <!-- === Orte in der Nähe === -->
    <!-- Breite und Länge eines Orts als Zahlen; leer, wenn er keine Koordinaten hat -->
    <xsl:function name="mam:coords" as="xs:double*">
        <xsl:param name="place" as="element()"/>
        <xsl:sequence
            select="
                for $part in tokenize(normalize-space($place/tei:location[@type = 'coords'][1]/tei:geo[1]), ' ')
                return
                    number(replace($part, ',', '.'))"
        />
    </xsl:function>
    <!-- Länder, Städte, Bezirke u. Ä. (GeoNames-Klassen A und P) haben keine sinnvolle Entfernung -->
    <xsl:function name="mam:is-area" as="xs:boolean">
        <xsl:param name="place" as="element()"/>
        <xsl:sequence select="exists($place/tei:desc[@type = 'entity_type'][matches(., '(^|\()[AP]\.')])"/>
    </xsl:function>
    <!-- Rasterfelder von 0,01 Grad, damit nicht jeder Ort mit jedem verglichen wird -->
    <xsl:key name="place-by-cell"
        match="tei:place[count(mam:coords(.)) = 2][not(mam:is-area(.))]"
        use="concat(floor(mam:coords(.)[1] * 100), '_', floor(mam:coords(.)[2] * 100))"/>

    <xsl:template name="nearby_places">
        <xsl:variable name="radius" select="500"/>
        <xsl:variable name="here" select="."/>
        <xsl:variable name="coords" select="mam:coords(.)"/>
        <xsl:if test="count($coords) = 2 and not(mam:is-area(.))">
            <xsl:variable name="metres-per-degree" select="111195"/>
            <xsl:variable name="lon-scale" select="math:cos($coords[1] * math:pi() div 180)"/>
            <xsl:variable name="candidates" as="element()*">
                <xsl:for-each select="
                        for $dy in -1 to 1, $dx in -2 to 2
                        return
                            concat(floor($coords[1] * 100) + $dy, '_', floor($coords[2] * 100) + $dx)">
                    <xsl:sequence select="key('place-by-cell', ., root($here))"/>
                </xsl:for-each>
            </xsl:variable>
            <xsl:variable name="nearby" as="element()*">
                <xsl:for-each select="$candidates except $here">
                    <xsl:variable name="other" select="mam:coords(.)"/>
                    <xsl:variable name="distance" select="
                            math:sqrt(math:pow(($other[1] - $coords[1]) * $metres-per-degree, 2)
                            + math:pow(($other[2] - $coords[2]) * $metres-per-degree * $lon-scale, 2))"/>
                    <xsl:if test="$distance le $radius">
                        <near id="{@xml:id}" name="{normalize-space(tei:placeName[1])}"
                            distance="{$distance}"/>
                    </xsl:if>
                </xsl:for-each>
            </xsl:variable>
            <xsl:if test="exists($nearby)">
                <div id="in-der-naehe" style="margin-bottom:35px; margin-top:50px;">
                    <h2 class="mb-3"><xsl:value-of select="local:translate('place.nearby')"/></h2>
                    <ul>
                        <xsl:for-each select="$nearby">
                            <xsl:sort select="number(@distance)" data-type="number"/>
                            <xsl:sort select="@name"/>
                            <xsl:if test="position() le 8">
                                <li>
                                    <a href="{local:get-url(string(@id))}"><xsl:value-of select="@name"/></a>
                                    <xsl:text> </xsl:text>
                                    <span class="text-muted">
                                        <xsl:choose>
                                            <!-- Entfernung auf 10 m gerundet -->
                                            <xsl:when test="number(@distance) lt 5">
                                                <xsl:value-of select="local:translate('place.nearby_same')"/>
                                            </xsl:when>
                                            <xsl:otherwise>
                                                <xsl:value-of select="concat(round(number(@distance) div 10) * 10, ' m')"/>
                                            </xsl:otherwise>
                                        </xsl:choose>
                                    </span>
                                </li>
                            </xsl:if>
                        </xsl:for-each>
                    </ul>
                </div>
            </xsl:if>
        </xsl:if>
    </xsl:template>

    <!-- Eckdaten der Aufenthalte: Tage, Jahre, erster und letzter Nachweis -->
    <xsl:template name="stay_profile">
        <xsl:param name="events" as="element()*"/>
        <xsl:variable name="first" select="$events[@when = min($events/xs:date(@when))][1]"/>
        <xsl:variable name="last" select="$events[@when = max($events/xs:date(@when))][1]"/>
        <xsl:variable name="years" select="distinct-values($events/substring(@when, 1, 4))"/>
        <dl class="place-profile">
            <div>
                <dt><xsl:value-of select="local:translate('place.profile_days')"/></dt>
                <dd><xsl:value-of select="count($events)"/></dd>
            </div>
            <xsl:if test="count($events) gt 1">
                <div>
                    <dt><xsl:value-of select="local:translate('place.profile_years')"/></dt>
                    <dd><xsl:value-of select="count($years)"/></dd>
                </div>
            </xsl:if>
            <xsl:for-each select="if (count($events) gt 1) then ($first, $last) else $first">
                <div>
                    <dt>
                        <xsl:value-of select="local:translate(
                            if (count($events) = 1) then 'place.profile_only'
                            else if (position() = 1) then 'place.profile_first' else 'place.profile_last')"/>
                    </dt>
                    <dd>
                        <a href="{local:get-url('tag')}#{@when}">
                            <xsl:value-of select="
                                    if ($language = 'en') then
                                        format-date(xs:date(@when), '[D] [MNn] [Y]', 'en', (), ())
                                    else
                                        replace(tei:eventName, '^[^,]+,\s*', '')"/>
                        </a>
                    </dd>
                </div>
            </xsl:for-each>
        </dl>
    </xsl:template>

    <xsl:template match="tei:place" name="place_detail">
        <xsl:variable name="placeName1" select="tei:placeName[1]" as="xs:string"/>
        <xsl:variable name="current-xml-id" select="@xml:id" as="xs:string"/>
        <xsl:variable name="tag-page">
            <xsl:choose>
                <xsl:when test="$language = 'en'">tag-en.html</xsl:when>
                <xsl:otherwise>tag.html</xsl:otherwise>
            </xsl:choose>
        </xsl:variable>

        <xsl:variable name="events"
            select="key('stays-by-place', $current-xml-id, root($distinctPlaces))[1]/tei:listEvent/tei:event"/>
        <xsl:if test="exists($events)">
            <xsl:call-template name="stay_profile">
                <xsl:with-param name="events" select="$events"/>
            </xsl:call-template>
        </xsl:if>

        <!-- Inhaltsverzeichnis -->
        <div class="text-center my-4">
            <xsl:if test="./tei:location[@type = 'coords']/tei:geo">
                <a href="#karte" class="btn btn-outline-secondary btn-sm mx-2"><xsl:value-of select="local:translate('place.map')"/></a>
            </xsl:if>
            <a href="#zugehoerigkeiten" class="btn btn-outline-secondary btn-sm mx-2"><xsl:value-of select="local:translate('place.affiliations')"/></a>
            <xsl:if test="$events[1]">
                <a href="#aufenthalte" class="btn btn-outline-secondary btn-sm mx-2"><xsl:value-of select="local:translate('place.stays')"/></a>
            </xsl:if>
        </div>

        <xsl:choose>
            <xsl:when test="./tei:location[@type = 'coords']/tei:geo">
                <div id="karte" style="margin-bottom:35px; margin-top:50px;">
                    <h2 class="mb-3"><xsl:value-of select="local:translate('place.map')"/></h2>
                    <xsl:if
                        test="key('only-relevant-uris', tei:idno/@subtype, $relevant-uris)[1]">
                        <div class="container w-75 mx-auto mb-2">
                            <p class="text-center">
                                <xsl:variable name="idnos-of-current" as="node()">
                                    <xsl:element name="nodeset_place">
                                        <xsl:for-each select="tei:idno[not(@type='wienerschnitzler') and not(@subtype='wienerschnitzler')]">
                                          <xsl:copy-of select="."/>
                                        </xsl:for-each>
                                    </xsl:element>
                                </xsl:variable>
                                <xsl:call-template name="mam:idnosToLinks">
                                    <xsl:with-param name="idnos-of-current"
                                        select="$idnos-of-current"/>
                                </xsl:call-template>
                            </p>
                        </div>
                    </xsl:if>
                    <div class="mx-auto" style="max-width: 800px; width: 100%;">
                        <div id="mapContainer" class="position-relative" style="width: 100%; height: 300px; overflow: hidden;">
                            <button type="button" class="btn-close position-absolute top-0 end-0 m-2"
                                    onclick="document.getElementById('mapContainer').style.display='none';"
                                    style="z-index: 1000;">
                                <xsl:attribute name="aria-label">
                                    <xsl:value-of select="local:translate('place.close_map')"/>
                                </xsl:attribute>
                            </button>
                            <div id="map_detail" style="height: 100%; width: 100%;"/>
                        </div>
                        <xsl:if test=".//tei:location">
                            <xsl:variable name="mlat"
                                select="replace(tokenize(./tei:location[@type = 'coords'][1]/tei:geo[1], '\s')[1], ',', '.')"/>
                            <xsl:variable name="mlong"
                                select="replace(tokenize(./tei:location[@type = 'coords'][1]/tei:geo[1], '\s')[2], ',', '.')"/>
                            <xsl:variable name="mappin"
                                select="concat('mlat=',$mlat, '&amp;mlon=', $mlong)"
                                as="xs:string"/>
                            <xsl:variable name="openstreetmapurl"
                                select="concat('https://www.openstreetmap.org/?', $mappin, '#map=12/', $mlat, '/', $mlong)"/>
                            <a class="osm-link d-block mt-2">
                                <xsl:attribute name="href">
                                    <xsl:value-of select="$openstreetmapurl"/>
                                </xsl:attribute>
                                <xsl:attribute name="target">
                                    <xsl:text>_blank</xsl:text>
                                </xsl:attribute>
                                <xsl:attribute name="rel">
                                    <xsl:text>noopener noreferrer</xsl:text>
                                </xsl:attribute>
                                <xsl:attribute name="aria-label">
                                    <xsl:value-of select="local:translate('place.openstreetmap_aria')"/>
                                </xsl:attribute>
                                <i class="bi bi-box-arrow-up-right" aria-hidden="true"/> <xsl:value-of select="local:translate('place.openstreetmap')"/> </a>
                        </xsl:if>
                    </div>
                </div>
            </xsl:when>
            <xsl:otherwise>
                <p class="buttonreihe text-center">
                    <xsl:variable name="idnos-of-current" as="node()">
                        <xsl:element name="nodeset_place">
                            <xsl:for-each select="tei:idno">
                                <xsl:copy-of select="."/>
                            </xsl:for-each>
                        </xsl:element>
                    </xsl:variable>
                    <xsl:call-template name="mam:idnosToLinks">
                        <xsl:with-param name="idnos-of-current" select="$idnos-of-current"/>
                    </xsl:call-template>
                </p>
            </xsl:otherwise>
        </xsl:choose>
        <div id="zugehoerigkeiten" style="margin-bottom:35px; margin-top:50px;">
            <h2 class="mb-3"><xsl:value-of select="local:translate('place.affiliations')"/></h2>
            <table class="table entity-table">
                            <xsl:if
                                test="count(distinct-values(tei:placeName[not(@type = 'legacy-name') and not(@type = 'legacy-name-merge')])) gt 1">
                                <tr>
                                    <th> <xsl:value-of select="local:translate('place.name_variants')"/> </th>
                                    <td>
                                        <ul>
                                            <xsl:for-each
                                                select="distinct-values(tei:placeName[not(@type = 'legacy-name') and not(@type = 'legacy-name-merge') and not(. = $placeName1)])">
                                                <li>
                                                  <xsl:value-of select="."/>
                                                </li>
                                            </xsl:for-each>
                                        </ul>
                                    </td>
                                </tr>
                            </xsl:if>
                            <xsl:if test="./tei:location[@type = 'located_in_place']">
                                <tr>
                                    <th> <xsl:value-of select="local:translate('place.affiliation')"/> </th>
                                    <td>
                                        <ul>
                                            <xsl:for-each
                                                select="tei:location[@type = 'located_in_place']">
                                                <li>
                                                  <xsl:choose>
                                                  <xsl:when
                                                  test="mam:is-id-in-list(tei:placeName/@key)">
                                                  <a href="{local:get-url(string(./tei:placeName/@key))}">
                                                  <xsl:value-of select="./tei:placeName"/>
                                                  </a>
                                                  </xsl:when>
                                                  <xsl:otherwise>
                                                  <xsl:value-of select="./tei:placeName"/>
                                                  </xsl:otherwise>
                                                  </xsl:choose>
                                                </li>
                                            </xsl:for-each>
                                        </ul>
                                    </td>
                                </tr>
                            </xsl:if>
                            <xsl:if
                                test="ancestor::tei:listPlace/tei:place[tei:location[@type = 'located_in_place']/tei:placeName/@key = $current-xml-id][1]">
                                <tr>
                                    <th> <xsl:value-of select="local:translate('place.contains')"/> </th>
                                    <td>
                                        <ul>
                                            <xsl:for-each
                                                select="ancestor::tei:listPlace/tei:place[tei:location[@type = 'located_in_place']/tei:placeName/@key = $current-xml-id]">
                                                <xsl:variable name="placeName"
                                                  select="tei:placeName[1]" as="xs:string"/>
                                                <li>
                                                  <xsl:element name="a">
                                                  <xsl:attribute name="href">
                                                  <xsl:value-of select="local:get-url(string(@xml:id))"/>
                                                  </xsl:attribute>
                                                  <xsl:value-of select="$placeName"/>
                                                  </xsl:element>
                                                </li>
                                            </xsl:for-each>
                                        </ul>
                                    </td>
                                </tr>
                            </xsl:if>
                            <xsl:if test="./tei:noteGrp">
                                <tr>
                                    <th> <xsl:value-of select="local:translate('place.residence_of')"/> </th>
                                    <td>
                                        <ul>
                                            <xsl:for-each select="descendant::tei:noteGrp/tei:note">
                                                <xsl:element name="a">
                                                  <xsl:attribute name="target">
                                                  <xsl:text>_blank</xsl:text>
                                                  </xsl:attribute>
                                                  <xsl:attribute name="href">
                                                  <xsl:value-of
                                                  select="concat('https://pmb.acdh.oeaw.ac.at/entity/', replace(replace(descendant::tei:persName/@ref, '#', ''), '#', ''), '/')"
                                                  />
                                                  </xsl:attribute>
                                                  <xsl:choose>
                                                  <xsl:when
                                                  test="descendant::tei:persName/tei:surname and descendant::tei:persName/tei:forename">
                                                  <xsl:value-of
                                                  select="concat(descendant::tei:persName/tei:forename, ' ', descendant::tei:persName/tei:surname)"
                                                  />
                                                  </xsl:when>
                                                  <xsl:when
                                                  test="descendant::tei:persName/tei:surname">
                                                  <xsl:value-of
                                                  select="descendant::tei:persName/tei:surname"/>
                                                  </xsl:when>
                                                  <xsl:when
                                                  test="descendant::tei:persName/tei:forename">
                                                  <xsl:value-of
                                                  select="descendant::tei:persName/tei:forename"/>
                                                  </xsl:when>
                                                  <xsl:otherwise>
                                                  <xsl:value-of select="descendant::tei:persName"/>
                                                  </xsl:otherwise>
                                                  </xsl:choose>
                                                </xsl:element>
                                                <xsl:if test="not(position() = last())">
                                                  <xsl:text>, </xsl:text>
                                                </xsl:if>
                                            </xsl:for-each>
                                        </ul>
                                    </td>
                                </tr>
                            </xsl:if>
            </table>
        </div>
        <xsl:call-template name="nearby_places"/>
        <div>
            <xsl:if
                test="$events[1]">
                <xsl:variable name="anzahl-aufenthalte" as="xs:int">
                    <xsl:value-of
                        select="count($events)"
                    />
                </xsl:variable>
                <div id="aufenthalte" style="margin-bottom:35px; margin-top:50px;">
                    <h2 class="mb-3">
                        <xsl:choose>
                            <xsl:when test="$anzahl-aufenthalte = 1">
                                <xsl:value-of select="local:translate('place.stays_one')"/>
                            </xsl:when>
                            <xsl:otherwise>
                                <xsl:value-of select="$anzahl-aufenthalte"/>
                                <xsl:text> </xsl:text>
                                <xsl:value-of select="local:translate('place.stays_many')"/>
                            </xsl:otherwise>
                        </xsl:choose>
                    </h2>
                    <div>
                                <!-- Balkendiagramm -->
                                <xsl:variable name="start-year" select="1869"/>
                                <xsl:variable name="end-year" select="1931"/>
                                <xsl:variable name="years" select="$start-year to $end-year"/>
                                <!-- Höchste Ereignisanzahl berechnen -->
                                <xsl:variable name="max-count" as="xs:int">
                                    <xsl:value-of select="
                                            max(for $year in $years
                                            return
                                                count($events[year-from-date(@when) = $year]))"
                                    />
                                </xsl:variable>
                                <xsl:if test="$max-count &gt; 0">
                                    <!-- Schrittweite für die Y-Achse berechnen -->
                                    <xsl:variable name="y-step" select="
                                            if ($max-count gt 100) then 25
                                            else if ($max-count gt 20) then 10
                                            else if ($max-count gt 5) then 5
                                            else 1"/>
                                    <svg xmlns="http://www.w3.org/2000/svg" width="100%"
                                        height="300" viewBox="0 0 1000 300" role="img" aria-labelledby="svg-title svg-desc">
                                        <title id="svg-title"><xsl:value-of select="local:translate('place.svg_title')"/></title>
                                        <desc id="svg-desc"><xsl:value-of select="local:translate('place.svg_desc')"/></desc>
                                        <!-- Achsen -->
                                        <line x1="50" y1="10" x2="50" y2="250" stroke="black"/>
                                        <line x1="50" y1="250" x2="950" y2="250" stroke="black"/>
                                        <!-- Dynamische Y-Achsen-Beschriftungen mit Zwischenstrichen -->
                                        <xsl:variable name="max-steps"
                                            select="xs:integer(floor($max-count div $y-step))"/>
                                        <!-- Haupt- und Zwischenstriche auf der Y-Achse -->
                                        <xsl:for-each select="
                                                for $i in 0 to $max-steps
                                                return
                                                    $i * $y-step">
                                            <xsl:variable name="count" select="."/>
                                            <!-- Hauptstrich -->
                                            <line x1="45" y1="{250 - $count * (240 div $max-count)}"
                                                x2="50" y2="{250 - $count * (240 div $max-count)}"
                                                stroke="black"/>
                                            <text x="40" y="{255 - $count * (240 div $max-count)}"
                                                font-size="10" text-anchor="end">
                                                <xsl:value-of select="$count"/>
                                            </text>
                                            <!-- Zwischenstriche -->
                                            <xsl:for-each select="(1 to 4)[$y-step gt 1][$count + . * $y-step div 5 le $max-count]">
                                                <xsl:variable name="sub-step"
                                                  select="$count + (. * $y-step div 5)"/>
                                                <line x1="47"
                                                  y1="{250 - $sub-step * (240 div $max-count)}"
                                                  x2="50"
                                                  y2="{250 - $sub-step * (240 div $max-count)}"
                                                  stroke="gray"/>
                                            </xsl:for-each>
                                        </xsl:for-each>
                                        <!-- Jahrzehnte-Beschriftungen und Hauptstriche auf der X-Achse -->
                                        <xsl:for-each select="$years[position() mod 10 = 2]">
                                            <xsl:variable name="year" select="."/>
                                            <xsl:if test="$year mod 10 = 0">
                                                <!-- Hauptstrich -->
                                                <line x1="{50 + ($year - $start-year) * 10}"
                                                  y1="250" x2="{50 + ($year - $start-year) * 10}"
                                                  y2="255" stroke="black"/>
                                                <!-- Beschriftung -->
                                                <text x="{50 + ($year - $start-year) * 10}" y="270"
                                                  font-size="10" text-anchor="middle">
                                                  <xsl:value-of select="$year"/>
                                                </text>
                                            </xsl:if>
                                            <!-- Zwischenstriche -->
                                            <xsl:for-each select="1 to 9">
                                                <xsl:variable name="sub-step-x"
                                                  select="$year + . * 1"/>
                                                <line x1="{50 + ($sub-step-x - $start-year) * 10}"
                                                  y1="250"
                                                  x2="{50 + ($sub-step-x - $start-year) * 10}"
                                                  y2="253" stroke="gray"/>
                                            </xsl:for-each>
                                        </xsl:for-each>
                                        <!-- Balken -->
                                        <xsl:for-each select="$years">
                                            <xsl:variable name="year" select="."/>
                                            <xsl:variable name="count-year-events" as="xs:int">
                                                <xsl:value-of
                                                  select="count($events[year-from-date(@when) = $year])"
                                                />
                                            </xsl:variable>
                                            <rect x="{50 + ($year - $start-year) * 10 - 4}"
                                                y="{250 - $count-year-events * (240 div $max-count)}"
                                                width="8"
                                                height="{$count-year-events * (240 div $max-count)}"
                                                fill="#045344">
                                                <title><xsl:value-of select="concat($year, ': ', $count-year-events)"/></title>
                                            </rect>
                                        </xsl:for-each>
                                    </svg>
                                </xsl:if>
                            </div>
                            <div>
                                <xsl:choose>
                                    <xsl:when test="$anzahl-aufenthalte lt 12">
                                        <ul>
                                            <xsl:for-each
                                                select="$events">
                                                <li>
                                                  <a href="{concat($tag-page, '#', @when)}">
                                                  <xsl:value-of select="tei:eventName"/>
                                                  </a>
                                                </li>
                                            </xsl:for-each>
                                        </ul>
                                    </xsl:when>
                                    <xsl:otherwise>
                                        <ul>
                                            <xsl:for-each-group
                                                select="$events"
                                                group-by="substring(@when, 1, 4)">
                                                <details>
                                                  <summary>
                                                  <!-- Jahr und Anzahl -->
                                                  <xsl:value-of
                                                  select="concat(current-grouping-key(), ' (', count(current-group()), ')')"
                                                  />
                                                  </summary>
                                                  <ul>
                                                  <!-- Ereignisse innerhalb des Jahres -->
                                                  <xsl:for-each select="current-group()">
                                                  <li>
                                                  <a href="{concat($tag-page, '#', @when)}"
                                                  >
                                                  <xsl:value-of select="tei:eventName"/>
                                                  </a>

                                                  </li>
                                                  </xsl:for-each>
                                                  </ul>
                                                </details>
                                            </xsl:for-each-group>
                                        </ul>
                                    </xsl:otherwise>
                                </xsl:choose>
                            </div>
                </div>
            </xsl:if>
        </div>
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
            integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin=""/>
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""/>
    </xsl:template>
    <!-- Function to check if a value is in the list -->
    <xsl:function name="mam:is-id-in-list" as="xs:boolean">
        <xsl:param name="searchValue" as="xs:string"/>
        <xsl:sequence select="$searchValue = $currentDocumentIds"/>
    </xsl:function>
</xsl:stylesheet>
