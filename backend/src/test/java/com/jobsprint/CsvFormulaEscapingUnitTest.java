package com.jobsprint;

import com.jobsprint.service.ApplicationService;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CsvFormulaEscapingUnitTest {

    @Test
    void escapesFormulaInjectionPrefixesAndQuotesSafely() {
        assertThat(ApplicationService.csvCell("=SUM(A1:A2)")).isEqualTo("'=SUM(A1:A2)");
        assertThat(ApplicationService.csvCell("+cmd|' /C calc'!A0")).isEqualTo("'+cmd|' /C calc'!A0");
        assertThat(ApplicationService.csvCell("-2+3")).isEqualTo("'-2+3");
        assertThat(ApplicationService.csvCell("@SUM(1+1)")).isEqualTo("'@SUM(1+1)");
        assertThat(ApplicationService.csvCell("Acme, \"Inc.\"")).isEqualTo("\"Acme, \"\"Inc.\"\"\"");
        assertThat(ApplicationService.csvCell("Normal Company")).isEqualTo("Normal Company");
        assertThat(ApplicationService.csvCell(null)).isEqualTo("");
    }
}
