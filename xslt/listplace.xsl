<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
    xmlns:tei="http://www.tei-c.org/ns/1.0" xmlns:xs="http://www.w3.org/2001/XMLSchema"
    xmlns:local="http://dse-static.foo.bar"
    version="2.0" exclude-result-prefixes="xsl tei xs local">
    <xsl:import href="partials/shared.xsl"/>
    <xsl:import href="partials/html_navbar.xsl"/>
    <xsl:import href="partials/html_head.xsl"/>
    <xsl:import href="partials/html_footer.xsl"/>
    <xsl:import href="partials/place.xsl"/>
    <xsl:output encoding="UTF-8" media-type="text/html" method="html" version="5.0" indent="yes"
        omit-xml-declaration="yes"/>
    <xsl:param name="distinctPlaces"
        select="document('../data/editions/xml/wienerschnitzler_distinctPlaces.xml')/tei:TEI/tei:text/tei:body/tei:listPlace"
        as="node()"/>
    <xsl:variable name="place_types" select="document('../data/indices/ortstypen.xml')"/>

    <!-- Function to translate place type.
         entity_type_literal contains the German label from PMB (e.g. "Wohngebäude"),
         which is looked up in ortstypen.xml. -->
    <xsl:function name="local:translate-place-type" as="xs:string">
        <xsl:param name="raw" as="xs:string"/>
        <xsl:variable name="match" select="$place_types//item[name[@xml:lang='de'] = $raw][1]"/>
        <xsl:choose>
            <xsl:when test="$match">
                <xsl:choose>
                    <xsl:when test="$language = 'en'">
                        <xsl:value-of select="$match/name[@xml:lang='en']"/>
                    </xsl:when>
                    <xsl:otherwise>
                        <xsl:value-of select="$match/name[@xml:lang='de']"/>
                    </xsl:otherwise>
                </xsl:choose>
            </xsl:when>
            <xsl:otherwise>
                <xsl:value-of select="$raw"/>
            </xsl:otherwise>
        </xsl:choose>
    </xsl:function>

    <xsl:template match="/">
        <xsl:variable name="doc_title" select="local:translate('listplace.title')"/>
        <xsl:variable name="doc_description" select="local:translate-with-counts('listplace.meta_description')"/>
        <xsl:variable name="page_filename">
            <xsl:choose>
                <xsl:when test="$language = 'en'">listplace-en.html</xsl:when>
                <xsl:otherwise>listplace.html</xsl:otherwise>
            </xsl:choose>
        </xsl:variable>
        <html class="h-100">
            <xsl:attribute name="lang">
                <xsl:value-of select="$language"/>
            </xsl:attribute>
            <head>
                <xsl:call-template name="html_head">
                    <xsl:with-param name="html_title" select="$doc_title"/>
                    <xsl:with-param name="page_description" select="$doc_description"/>
                    <xsl:with-param name="page_url" select="concat($base_url, '/', $page_filename)"/>
                </xsl:call-template>
                <link
                    href="https://unpkg.com/tabulator-tables@5.5.2/dist/css/tabulator_bootstrap5.min.css"
                    rel="stylesheet"/>
                <style>
                    /* Accessibility improvements for better color contrast */
                    .tabulator-table a {
                        color: #0056b3 !important; /* Darker blue for better contrast */
                        text-decoration: underline;
                    }
                    .tabulator-table a:hover {
                        color: #003d82 !important; /* Even darker on hover */
                    }
                    .tabulator-table a:visited {
                        color: #6f42c1 !important; /* Purple for visited links with good contrast */
                    }
                    /* Ensure proper table semantics */
                    .tabulator {
                        role: table;
                    }
                    .tabulator-header {
                        role: rowgroup;
                    }
                    .tabulator-tableholder .tabulator-table {
                        role: rowgroup;
                    }
                </style>
                <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
                    integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin=""/>
                <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""/>
                <link rel="stylesheet"
                    href="https://unpkg.com/leaflet.markercluster@1.4.1/dist/MarkerCluster.css"/>
                <link rel="stylesheet"
                    href="https://unpkg.com/leaflet.markercluster@1.4.1/dist/MarkerCluster.Default.css"/>
                <script src="https://unpkg.com/leaflet.markercluster@1.4.1/dist/leaflet.markercluster.js"/>
            </head>
            <body class="d-flex flex-column h-100">
                <xsl:call-template name="nav_bar"/>
                <main class="container" id="main-content">
                    <div class="col">
                        <h1>
                            <xsl:value-of select="tokenize($doc_title, ' \| ')[1]"/>
                        </h1>
                        <div id="map"/>
                        <table id="placesTable"
                            style="width:100%; margin: auto;">
                            <thead>
                                <tr>
                                    <th scope="col"><xsl:value-of select="local:translate('listplace.table_placename')"/></th>
                                    <th scope="col"><xsl:value-of select="local:translate('listplace.table_affiliations')"/></th>
                                    <th scope="col"><xsl:value-of select="local:translate('listplace.table_mentions')"/></th>
                                    <th scope="col"><xsl:value-of select="local:translate('listplace.table_type')"/></th>
                                    <th scope="col"><xsl:value-of select="local:translate('listplace.table_residents')"/></th>
                                    <th scope="col"><xsl:value-of select="local:translate('listplace.table_lat')"/></th>
                                    <th scope="col"><xsl:value-of select="local:translate('listplace.table_lng')"/></th>
                                    <th scope="col"><xsl:value-of select="local:translate('listplace.table_link')"/></th>
                                </tr>
                            </thead>
                            <tbody>
                                <xsl:for-each select=".//tei:place[(child::tei:location[@type='coords']/tei:geo)]">
                                    <xsl:variable name="id">
                                        <xsl:value-of select="data(@xml:id)"/>
                                    </xsl:variable>
                                    <tr>
                                        <td>
                                            <xsl:value-of
                                                select="descendant::tei:placeName[1]/text()"/>
                                        </td>
                                        <td>
                                            <xsl:for-each select="descendant::tei:location[@type='located_in_place']">
                                                <xsl:value-of select="tei:placeName[1]"/>
                                                <xsl:if test="not(position()=last())">
                                                    <xsl:text>, </xsl:text>
                                                </xsl:if>
                                            </xsl:for-each>
                                        </td>
                                        <td><!-- Erwähnungen -->
                                            <xsl:value-of
                                                select="$distinctPlaces/tei:place[@xml:id = $id]/tei:listEvent/count(tei:event)"
                                            />
                                        </td>
                                        <td><!-- Typ -->
                                            <xsl:value-of
                                                select="local:translate-place-type(normalize-space(descendant::tei:desc[@type='entity_type_literal'][1]/text()))"/>
                                        </td>
                                        <td><!-- Personen -->
                                            <xsl:for-each select="descendant::tei:noteGrp/tei:note">
                                                <xsl:choose>
                                                    <xsl:when test="descendant::tei:persName/tei:surname and descendant::tei:persName/tei:forename">
                                                        <xsl:value-of select="concat( descendant::tei:persName/tei:forename, ' ', descendant::tei:persName/tei:surname)"/>
                                                    </xsl:when>
                                                    <xsl:when test="descendant::tei:persName/tei:surname">
                                                        <xsl:value-of select="descendant::tei:persName/tei:surname"/>
                                                    </xsl:when>
                                                    <xsl:when test="descendant::tei:persName/tei:forename">
                                                        <xsl:value-of select="descendant::tei:persName/tei:forename"/>
                                                    </xsl:when>
                                                    <xsl:otherwise>
                                                        <xsl:value-of select="descendant::tei:persName"/>
                                                    </xsl:otherwise>
                                                </xsl:choose>
                                                <xsl:if test="not(position()=last())">
                                                    <xsl:text>, </xsl:text>
                                                </xsl:if>
                                                
                                            </xsl:for-each>
                                        </td>
                                        <td>
                                            <xsl:choose>
                                                <xsl:when test="child::tei:location[@type='coords']/tei:geo">
                                                    <xsl:value-of
                                                        select="replace(tokenize(child::tei:location[@type='coords'][1]/tei:geo/text(), ' ')[1], ',', '.')"
                                                    />
                                                </xsl:when>
                                            </xsl:choose>
                                        </td>
                                        <td>
                                            <xsl:choose>
                                                <xsl:when test="child::tei:location[@type='coords']/tei:geo">
                                                    <xsl:value-of
                                                        select="replace(tokenize(child::tei:location[@type='coords'][1]/tei:geo/text(), ' ')[last()], ',', '.')"
                                                    />
                                                </xsl:when>
                                            </xsl:choose>
                                        </td>
                                        <td>
                                            <xsl:value-of select="$id"/>
                                        </td>
                                    </tr>
                                </xsl:for-each>
                            </tbody>
                        </table>
                    </div>
                </main>
                <xsl:call-template name="html_footer"/>
                <script type="text/javascript" src="https://unpkg.com/tabulator-tables@5.5.2/dist/js/tabulator.min.js"/>
                <xsl:choose>
                    <xsl:when test="$language = 'en'">
                        <script src="js/listplace_map_table_cfg_en.js"/>
                    </xsl:when>
                    <xsl:otherwise>
                        <script src="js/listplace_map_table_cfg.js"/>
                    </xsl:otherwise>
                </xsl:choose>
                <script src="js/listplace_map_and_table.js"/>
                <script>
                    build_map_and_table(map_cfg, table_cfg, wms_cfg=null, tms_cfg=null);
                </script>
            </body>
        </html>
        <xsl:for-each select=".//tei:place[@xml:id]">
            <xsl:variable name="base-id" select="./@xml:id"/>
            <xsl:variable name="filename">
                <xsl:choose>
                    <xsl:when test="$language = 'en'">
                        <xsl:value-of select="concat($base-id, '-en.html')"/>
                    </xsl:when>
                    <xsl:otherwise>
                        <xsl:value-of select="concat($base-id, '.html')"/>
                    </xsl:otherwise>
                </xsl:choose>
            </xsl:variable>
            <xsl:variable name="name"
                select="normalize-space(string-join(./tei:placeName[1]//text()))"/>
            <xsl:result-document href="{$filename}">
                <html class="h-100 w-100">
                    <xsl:attribute name="lang">
                        <xsl:value-of select="$language"/>
                    </xsl:attribute>
                    <head>
                        <xsl:call-template name="html_head">
                            <xsl:with-param name="html_title" select="$name"/>
                            <xsl:with-param name="page_description" select="concat(local:translate('place.meta_description_prefix'), $name, local:translate('place.meta_description_suffix'))"/>
                            <xsl:with-param name="page_url" select="concat($base_url, '/', $filename)"/>
                        </xsl:call-template>
                    </head>
                    <body class="w-100 h-100">
                        <xsl:call-template name="nav_bar"/>
                        <main class="container" id="main-content">
                            <div class="col">
                                <h1>
                                    <xsl:value-of select="$name"/>
                                </h1>
                                <xsl:call-template name="place_detail"/>
                            </div>
                        </main>
                        <xsl:call-template name="html_footer"/>
                        <xsl:if test="./tei:location/tei:geo">
                            <link rel="stylesheet"
                                href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
                                integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
                                crossorigin=""/>
                            <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""/>
                            <script>
                                var lat = <xsl:value-of select="replace(tokenize(./tei:location[1]/tei:geo[1]/text(), ' ')[1], ',', '.')"/>;
                                var long = <xsl:value-of select="replace(tokenize(./tei:location[1]/tei:geo[1]/text(), ' ')[2], ',', '.')"/>;
                                $("#map_detail").css("height", "500px");
                                var map = L.map('map_detail').setView([Number(lat), Number(long)], 13);
                                L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_26sm_2_0e50b9fd4fe72d9d8965bdb3', {
                                maxZoom: 19,
                                attribution: '&amp;copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &amp;copy; <a href="https://carto.com/attributions">CARTO</a>'
                                }).addTo(map);
                                var marker = L.marker([Number(lat), Number(long)]).addTo(map);
                                import('./js/historische-karten.js').then(function (module) {
                                    if (module.isInVienna(Number(lat), Number(long))) module.addHistoricMaps(map);
                                });
                            </script>
                            
                        </xsl:if>
                    </body>
                </html>
            </xsl:result-document>
        </xsl:for-each>
    </xsl:template>
</xsl:stylesheet>
