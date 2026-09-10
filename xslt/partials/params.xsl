<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet
    xmlns:tei="http://www.tei-c.org/ns/1.0"
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="2.0">
    <xsl:decimal-format name="de" grouping-separator="." decimal-separator=","/>
    <xsl:param name="directory_name">wienerschnitzler-static</xsl:param>
    <xsl:param name="project_title">Wiener Schnitzler – Schnitzlers Wien</xsl:param>
    <xsl:param name="redmine_id">18716</xsl:param>
    <xsl:param name="project_short_title">wienerschnitzler</xsl:param>
    <xsl:param name="github_url">https://github.com/wiener-moderne-verein/wienerschnitzler-static</xsl:param>
    <xsl:param name="html_title">wienerschnitzler</xsl:param>
    <xsl:param name="project_logo">images/logo.png</xsl:param>
    <xsl:param name="og_image">images/og-image.jpg</xsl:param>
    <xsl:param name="base_url">https://wienerschnitzler.org</xsl:param>
    <xsl:param name="data_repo">https://github.com/wiener-moderne-verein/wienerschnitzler-data</xsl:param>

    <!-- Language parameter: 'de' or 'en' -->
    <xsl:param name="language">de</xsl:param>

    <!-- Load translation file based on language parameter -->
    <xsl:variable name="translations" select="document(concat('../translations-', $language, '.xml'))/translations"/>

    <!-- Exact counts of places and stays, computed from the current data files
         so the numbers in the intro/meta texts always match the fetched data. -->
    <xsl:variable name="place_count" select="count(document('../../data/indices/listplace.xml')//tei:listPlace/tei:place)"/>
    <xsl:variable name="stay_count" select="count(document('../../data/editions/xml/wienerschnitzler_complete_nested.xml')//tei:listPlace/tei:place[not(descendant::tei:listPlace)])"/>

    <xsl:variable name="place_count_formatted" select="if ($language = 'de') then string($place_count) else format-number($place_count, '#,##0')"/>
    <xsl:variable name="stay_count_formatted" select="if ($language = 'de') then format-number($stay_count, '#.##0', 'de') else format-number($stay_count, '#,##0')"/>
</xsl:stylesheet>