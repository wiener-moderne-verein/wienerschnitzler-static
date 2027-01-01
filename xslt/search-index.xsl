<?xml version="1.0" encoding="UTF-8"?>
<!-- Erzeugt den Index für die Suche (html/js/suche.js) aus listplace.xml.
     Je Ort ein Array: [ID, Name, weitere Namen, Zugehörigkeiten, Typ, Aufenthaltstage, Bewohner:innen] -->
<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
    xmlns:tei="http://www.tei-c.org/ns/1.0" xmlns:xs="http://www.w3.org/2001/XMLSchema"
    xmlns:local="http://dse-static.foo.bar" version="2.0" exclude-result-prefixes="#all">
    <xsl:output method="text" encoding="UTF-8"/>
    <xsl:param name="language" select="'de'"/>

    <xsl:variable name="distinctPlaces"
        select="document('../data/editions/xml/wienerschnitzler_distinctPlaces.xml')"/>
    <xsl:variable name="place_types" select="document('../data/indices/ortstypen.xml')"/>
    <xsl:key name="place-by-id" match="tei:place" use="@xml:id"/>
    <xsl:key name="type-by-name" match="item" use="name[@xml:lang = 'de']"/>

    <xsl:function name="local:json" as="xs:string">
        <xsl:param name="value" as="xs:string?"/>
        <xsl:variable name="text" select="normalize-space($value)"/>
        <xsl:sequence
            select="concat('&quot;', replace(replace($text, '\\', '\\\\'), '&quot;', '\\&quot;'), '&quot;')"/>
    </xsl:function>

    <xsl:template match="/">
        <xsl:text>[</xsl:text>
        <xsl:for-each select=".//tei:place[@xml:id]">
            <xsl:variable name="name" select="string(tei:placeName[1])"/>
            <xsl:variable name="type"
                select="normalize-space(tei:desc[@type = 'entity_type_literal'][1])"/>
            <xsl:variable name="type-en"
                select="key('type-by-name', $type, $place_types)[1]/name[@xml:lang = 'en']"/>
            <xsl:variable name="people" as="xs:string*">
                <xsl:for-each select="tei:noteGrp/tei:note/tei:persName">
                    <xsl:sequence select="normalize-space(
                        if (tei:forename or tei:surname) then string-join((tei:forename, tei:surname), ' ') else .)"/>
                </xsl:for-each>
            </xsl:variable>
            <xsl:if test="position() gt 1">
                <xsl:text>,&#10;</xsl:text>
            </xsl:if>
            <xsl:text>[</xsl:text>
            <xsl:value-of separator="," select="
                local:json(@xml:id),
                local:json($name),
                local:json(string-join(distinct-values(tei:placeName[not(starts-with(@type, 'legacy-name'))][. != $name]), '; ')),
                local:json(string-join(tei:location[@type = 'located_in_place']/tei:placeName[1], ', ')),
                local:json(if ($language = 'en' and $type-en) then $type-en else $type),
                count(key('place-by-id', @xml:id, $distinctPlaces)[1]/tei:listEvent/tei:event),
                local:json(string-join(distinct-values($people), ', '))"/>
            <xsl:text>]</xsl:text>
        </xsl:for-each>
        <xsl:text>]</xsl:text>
    </xsl:template>
</xsl:stylesheet>
