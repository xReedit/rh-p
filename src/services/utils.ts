import * as fs from 'fs';
import * as path from 'path';

export const inputConMayusculas = (field: any) => { 
    field.target.value = field.target.value.toUpperCase()
}

export const conMayusculas = (field: string) => {
    return field.toUpperCase()
}

export const convertValuesUpperCase = (obj: any): object => {
    for (let x in obj) {
        obj[x] = obj[x].toUpperCase();
    }

    return obj;
}

export function formatCurrency(numStr: string, currencyCode: string = "PEN"): string {
    const num = parseFloat(numStr);
    if (isNaN(num)) {
        return "0.00";
    }
    const formatter = new Intl.NumberFormat("es-PE", {
        style: "currency",
        currency: currencyCode,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: true
    });
    return formatter.format(num)
}

export function removeComaNum(numeroStr: string): number {
    // Reemplaza la coma por una cadena vacía
    const numeroSinComa = numeroStr.replace(",", "");

    // Convierte la cadena en un número de punto flotante
    const numero = parseFloat(numeroSinComa);

    // Devuelve el número
    return numero;
}

export function primeraLetraMayuscula(cadena: string): string {
    // Si la cadena está vacía, devuelve una cadena vacía
    if (!cadena) {return ""}
    if (cadena.length === 0) {
        return "";
    }

    // Convierte la primera letra a mayúscula y devuelve la cadena modificada
    return cadena.charAt(0).toUpperCase() + cadena.slice(1);
}

/**
 * "2026-09" -> "Setiembre 2026". Es lo que se imprime en la boleta.
 *
 * Tolera que no llegue nada: la boleta se abre con el periodo en la URL, y
 * entrar sin el -- un F5, un enlace viejo -- rompia la pantalla entera antes de
 * dibujar nada.
 */
export function getNomPerido(periodo): string {
    const partes = String(periodo || '').split('-')
    if (partes.length < 2) { return '' }
    return `${getNomMes(partes[1])} ${partes[0]}`
}


function getNomMes(mm): string {
    // OJO: a esta lista le faltaba AGOSTO.
    //
    // Al no estar, todos los meses de agosto en adelante se corrian un lugar:
    // una boleta de agosto decia "Setiembre", la de setiembre "Octubre", y la
    // de diciembre salia "undefined". En un documento que se le entrega
    // firmado al trabajador.
    const _listMes = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
                      'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre']
    return _listMes[mm - 1] || ''
}

export function imprimirHTML(html: string): void {
    const ventana = window.open('', '', 'width=800,height=600');
    if (ventana) {
        ventana.document.open();
        ventana.document.write(html);
        ventana.document.close();
        ventana.print();
    } else {
        console.error('No se pudo abrir la ventana de impresión.');
    }
}

// exceljs pesa ~1,2 MB: se baja recien al exportar, no con cada pantalla que use utils
export async function exportTableToExcel(tableId: string, filename: string) {
    const table = document.getElementById(tableId);
    if (!table) {
        console.error(`Table with ID "${tableId}" not found.`);
        return;
    }

    const mod: any = await import('exceljs');
    const ExcelJS = mod.Workbook ? mod : mod.default;
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Sheet 1');

    // Agregar encabezados
    const headerRow = table.getElementsByTagName('thead')[0].getElementsByTagName('tr')[0];
    const headerCells = headerRow.getElementsByTagName('th');
    const headerData = [];
    for (const cell of headerCells) {
        headerData.push(cell.innerText);
    }
    worksheet.addRow(headerData);

    // Agregar datos de las filas
    const rows = table.getElementsByTagName('tbody')[0].getElementsByTagName('tr');
    for (const row of rows) {
        const cells = row.getElementsByTagName('td');
        const rowData = [];
        for (const cell of cells) {
            rowData.push(cell.innerText);
        }
        worksheet.addRow(rowData);
    }

    workbook.xlsx.writeBuffer()
        .then(buffer => {
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${filename}.xlsx`;
            a.click();
            URL.revokeObjectURL(url);
        })
        .catch(error => {
            console.error('Error exporting table:', error);
        });
}



