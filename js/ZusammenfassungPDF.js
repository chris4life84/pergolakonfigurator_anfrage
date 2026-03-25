/**
 * ZusammenfassungPDF.js
 * PDF-Generierung für den Pergola-Konfigurator
 * Nutzt jsPDF (muss vorher geladen sein)
 */
(function() {
    'use strict';

    const COLORS = {
        primary: [139, 94, 40],       // mg-wood-600
        dark: [60, 40, 20],           // mg-wood-900
        text: [51, 51, 51],
        textLight: [120, 120, 120],
        accent: [210, 170, 100],      // mg-gold
        bgCard: [248, 244, 238],      // mg-cream
        white: [255, 255, 255],
        line: [200, 185, 160]
    };

    const PAGE = {
        width: 210,
        height: 297,
        marginLeft: 20,
        marginRight: 20,
        marginTop: 20,
        marginBottom: 25,
        contentWidth: 170  // 210 - 20 - 20
    };

    // Mapping-Funktionen
    const MAPPINGS = {
        typ: { freistehend: 'Freistehend', wandmontiert: 'Wandmontiert', angebaut: 'Angebaut' },
        dachForm: { pultdach: 'Pultdach', flachdach: 'Flachdach' },
        dachTyp: { glas: 'Glas', epdm: 'EPDM-Dachfolie' },
        glasFarbe: { klar: 'Klar', matt: 'Matt/Satiniert' },
        befestigung: { ankerplatte: 'Ankerplatte', einbetonieren: 'Einbetonieren', fundamentbloecke: 'Fundamentblöcke' },
        regenwasser: { rinne: 'Mit Rinne', vollprofil: 'Vollprofil', ohne: 'Ohne' }
    };

    function map(category, value) {
        if (!value) return '—';
        return (MAPPINGS[category] && MAPPINGS[category][value]) || value;
    }

    function formatRalColor(farbe) {
        if (!farbe) return '—';
        const ralMap = {
            ral7016: 'RAL 7016 Anthrazitgrau',
            ral9005: 'RAL 9005 Tiefschwarz',
            ral9016: 'RAL 9016 Verkehrsweiß',
            ral7035: 'RAL 7035 Lichtgrau',
            ral8017: 'RAL 8017 Schokoladenbraun',
            ral3000: 'RAL 3000 Feuerrot',
            ral5010: 'RAL 5010 Enzianblau',
            ral6005: 'RAL 6005 Moosgrün',
            ral1015: 'RAL 1015 Hellelfenbein'
        };
        return ralMap[farbe] || farbe.toUpperCase();
    }

    function formatPrice(value) {
        return new Intl.NumberFormat('de-DE', {
            style: 'currency', currency: 'EUR', minimumFractionDigits: 2
        }).format(value || 0);
    }

    function formatDate() {
        return new Date().toLocaleDateString('de-DE', {
            day: 'numeric', month: 'numeric', year: 'numeric'
        });
    }

    /**
     * Generiert das PDF
     */
    function generierePDF(data) {
        if (!window.jspdf) {
            alert('PDF-Bibliothek wird geladen. Bitte versuchen Sie es erneut.');
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        let y = PAGE.marginTop;

        const config = data.konfiguration || data.details || {};
        const rawPreis = data.preis || data.price || {};
        const preis = {
            netto: rawPreis.netto || rawPreis.net || 0,
            brutto: rawPreis.brutto || rawPreis.gross || 0,
            mwstSatz: rawPreis.mwstSatz || rawPreis.vatRate || 0.19,
            positionen: rawPreis.positionen || []
        };
        const isCarport = data.type === 'carport';

        // === SEITE 1: Übersicht ===

        // Header
        doc.setFillColor(...COLORS.primary);
        doc.rect(0, 0, PAGE.width, 40, 'F');

        doc.setTextColor(...COLORS.white);
        doc.setFontSize(22);
        doc.setFont('helvetica', 'bold');
        doc.text(isCarport ? 'Carport-Konfigurator' : 'Pergola-Konfigurator', PAGE.marginLeft, 18);

        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        doc.text('Ihre individuelle Konfiguration', PAGE.marginLeft, 28);

        doc.setFontSize(9);
        doc.text(formatDate(), PAGE.width - PAGE.marginRight, 28, { align: 'right' });

        y = 50;

        // Screenshot
        if (data.screenshot) {
            try {
                const imgWidth = PAGE.contentWidth;
                const imgHeight = imgWidth * 0.6; // 3:5 aspect ratio
                doc.addImage(data.screenshot, 'JPEG', PAGE.marginLeft, y, imgWidth, imgHeight);
                y += imgHeight + 10;
            } catch(e) {
                console.warn('Screenshot konnte nicht eingefügt werden:', e);
                y += 5;
            }
        }

        // Konfigurationsübersicht Titel
        doc.setTextColor(...COLORS.dark);
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('Konfigurationsübersicht', PAGE.marginLeft, y);
        y += 3;
        doc.setDrawColor(...COLORS.accent);
        doc.setLineWidth(0.8);
        doc.line(PAGE.marginLeft, y, PAGE.marginLeft + 60, y);
        y += 8;

        // Grunddaten Tabelle
        const breite = config.breite || data.details?.breite || 0;
        const tiefe = config.tiefe || data.details?.tiefe || 0;
        const hoehe = config.hoehe || data.details?.hoehe || 0;
        const typ = config.typ || data.details?.typ || 'freistehend';
        const dachForm = config.dachForm || data.details?.dachForm || '';
        const neigung = config.neigung || data.details?.neigung || 0;

        y = zeichneSectionHeader(doc, 'Grunddaten', y);
        y = zeichneZeile(doc, 'Maße (B × T × H)', `${breite.toFixed(2)} × ${tiefe.toFixed(2)} × ${hoehe.toFixed(2)} m`, y);
        y = zeichneZeile(doc, 'Aufbau', map('typ', typ), y);
        if (dachForm) y = zeichneZeile(doc, 'Dachform', map('dachForm', dachForm), y);
        if (neigung) y = zeichneZeile(doc, 'Neigung', `${neigung}°`, y);
        y += 5;

        // Dach
        const dachTyp = config.dachTyp || data.details?.dachTyp || 'glas';
        const glasFarbe = config.glasFarbe || data.details?.glasFarbe || '';
        const epdmFarbe = config.epdmFarbe || data.details?.epdmFarbe || '';
        const regenwasser = config.regenwasserAbfluss || data.details?.regenwasserAbfluss || '';

        y = zeichneSectionHeader(doc, 'Dach & Entwässerung', y);
        y = zeichneZeile(doc, 'Dachtyp', map('dachTyp', dachTyp), y);
        if (dachTyp === 'glas' && glasFarbe) {
            y = zeichneZeile(doc, 'Glasfarbe', map('glasFarbe', glasFarbe), y);
        }
        if (dachTyp === 'epdm' && epdmFarbe) {
            y = zeichneZeile(doc, 'EPDM-Farbe', epdmFarbe, y);
        }
        if (regenwasser) y = zeichneZeile(doc, 'Regenwasserabfluss', map('regenwasser', regenwasser), y);
        y += 5;

        // Konstruktion
        const material = config.material || data.details?.material || 'aluminium';
        const farbe = config.farbe || data.details?.farbe || '';
        const pfostenProfil = config.pfostenProfil || data.details?.pfostenProfil || '';
        const laengstraeger = config.laengstraegerProfil || data.details?.laengstraegerProfil || '';
        const quertraeger = config.quertraegerProfil || data.details?.quertraegerProfil || '';
        const befestigung = config.befestigung || data.details?.befestigung || '';

        y = zeichneSectionHeader(doc, 'Konstruktion', y);
        y = zeichneZeile(doc, 'Material', material.charAt(0).toUpperCase() + material.slice(1), y);
        if (farbe) y = zeichneZeile(doc, 'Farbe', formatRalColor(farbe), y);
        if (pfostenProfil) y = zeichneZeile(doc, 'Pfostenprofil', pfostenProfil + ' mm', y);
        if (laengstraeger) y = zeichneZeile(doc, 'Längsträger', laengstraeger + ' mm', y);
        if (quertraeger) y = zeichneZeile(doc, 'Querträger', quertraeger + ' mm', y);
        if (befestigung) y = zeichneZeile(doc, 'Befestigung', map('befestigung', befestigung), y);
        y += 5;

        // Seitenumbruch prüfen
        if (y > 240) {
            zeichneFooter(doc);
            doc.addPage();
            y = PAGE.marginTop;
        }

        // === Preisübersicht ===
        y = zeichneSectionHeader(doc, 'Preisübersicht', y);

        // Nach Gruppen zusammenfassen
        const positionen = preis.positionen || [];
        const gruppen = {};
        positionen.forEach(pos => {
            const g = pos.gruppe || 'sonstige';
            if (!gruppen[g]) gruppen[g] = { items: [], summe: 0 };
            gruppen[g].items.push(pos);
            gruppen[g].summe += (pos.betrag || 0);
        });

        const gruppenNamen = {
            konstruktion: 'Konstruktion',
            dach: 'Dach',
            montage: 'Montage & Transport',
            sonstige: 'Sonstiges'
        };

        Object.keys(gruppen).forEach(key => {
            const g = gruppen[key];
            doc.setTextColor(...COLORS.primary);
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.text(gruppenNamen[key] || key, PAGE.marginLeft + 2, y);
            doc.text(formatPrice(g.summe), PAGE.width - PAGE.marginRight, y, { align: 'right' });
            y += 6;
        });

        // Trennlinie
        y += 2;
        doc.setDrawColor(...COLORS.primary);
        doc.setLineWidth(0.5);
        doc.line(PAGE.marginLeft, y, PAGE.width - PAGE.marginRight, y);
        y += 6;

        // Netto
        const netto = preis.netto || preis.net || 0;
        const brutto = preis.brutto || preis.gross || 0;
        const mwstSatz = preis.mwstSatz || preis.vatRate || 0.19;
        const mwstProzent = mwstSatz > 1 ? mwstSatz : Math.round(mwstSatz * 100);

        doc.setTextColor(...COLORS.text);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text('Netto', PAGE.marginLeft + 2, y);
        doc.text(formatPrice(netto), PAGE.width - PAGE.marginRight, y, { align: 'right' });
        y += 6;

        doc.text(`MwSt. (${mwstProzent} %)`, PAGE.marginLeft + 2, y);
        doc.text(formatPrice(brutto - netto), PAGE.width - PAGE.marginRight, y, { align: 'right' });
        y += 6;

        // Brutto (fett)
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(...COLORS.dark);
        doc.text('Gesamtpreis (brutto)', PAGE.marginLeft + 2, y);
        doc.text(formatPrice(brutto), PAGE.width - PAGE.marginRight, y, { align: 'right' });
        y += 10;

        // Hinweis
        doc.setFontSize(8);
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(...COLORS.textLight);
        doc.text('Alle Preise verstehen sich inkl. Fertigung und Montage. Änderungen vorbehalten.', PAGE.marginLeft, y);

        // === Carport-Segmente (Seite 2) ===
        if (isCarport && data.pergolas && data.pergolas.length > 0) {
            zeichneFooter(doc);
            doc.addPage();
            y = PAGE.marginTop;

            doc.setTextColor(...COLORS.dark);
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.text('Carport-Segmente', PAGE.marginLeft, y);
            y += 3;
            doc.setDrawColor(...COLORS.accent);
            doc.setLineWidth(0.8);
            doc.line(PAGE.marginLeft, y, PAGE.marginLeft + 60, y);
            y += 10;

            data.pergolas.forEach((seg, i) => {
                if (y > 250) {
                    zeichneFooter(doc);
                    doc.addPage();
                    y = PAGE.marginTop;
                }

                y = zeichneSectionHeader(doc, `Segment #${i + 1}`, y);
                y = zeichneZeile(doc, 'Maße (B × T × H)', `${(seg.breite || 0).toFixed(2)} × ${(seg.tiefe || 0).toFixed(2)} × ${(seg.hoehe || 0).toFixed(2)} m`, y);
                if (seg.rotation) y = zeichneZeile(doc, 'Rotation', `${seg.rotation}°`, y);
                y = zeichneZeile(doc, 'Regenwasser', map('regenwasser', seg.regenwasserAbfluss), y);
                y += 8;
            });
        }

        // Footer auf letzter Seite
        zeichneFooter(doc);

        // Datei speichern
        const filename = isCarport ? 'carport-konfiguration.pdf' : 'pergola-konfiguration.pdf';
        doc.save(filename);
    }

    // Hilfsfunktionen

    function zeichneSectionHeader(doc, title, y) {
        doc.setFillColor(...COLORS.bgCard);
        doc.roundedRect(PAGE.marginLeft, y - 4, PAGE.contentWidth, 8, 2, 2, 'F');
        doc.setTextColor(...COLORS.primary);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text(title, PAGE.marginLeft + 4, y + 1);
        return y + 10;
    }

    function zeichneZeile(doc, label, wert, y) {
        doc.setTextColor(...COLORS.textLight);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text(label, PAGE.marginLeft + 4, y);

        doc.setTextColor(...COLORS.text);
        doc.setFont('helvetica', 'bold');
        doc.text(String(wert || '—'), PAGE.marginLeft + 70, y);

        return y + 5.5;
    }

    function zeichneFooter(doc) {
        const pageCount = doc.internal.getNumberOfPages();
        doc.setPage(pageCount);

        // Trennlinie
        doc.setDrawColor(...COLORS.line);
        doc.setLineWidth(0.3);
        doc.line(PAGE.marginLeft, PAGE.height - 18, PAGE.width - PAGE.marginRight, PAGE.height - 18);

        // Text
        doc.setTextColor(...COLORS.textLight);
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'normal');
        doc.text(
            'Erstellt mit dem Pergola-Konfigurator von Modul-Garten.de',
            PAGE.marginLeft,
            PAGE.height - 12
        );
        doc.text(
            formatDate(),
            PAGE.width - PAGE.marginRight,
            PAGE.height - 12,
            { align: 'right' }
        );
    }

    // Global verfügbar machen
    window.ZusammenfassungPDF = {
        generierePDF: generierePDF
    };

})();
