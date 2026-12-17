import MysqlClient from '../connections/mysqldb.js';
import { isManagerOrAbove, isInspectorOnly } from '../lib/constants/roles.js';
import userHelper from '../lib/helpers/userHelpers.js';
import { sanitizeDateField, sanitizeTimeField, todayLocalDateString, isoWeekFromDate } from '../lib/helpers/dateTimeHelpers.js';
import { appendServiceAccessScope, resolveClientScope } from '../lib/helpers/clientScope.js';

import { MAX_SERIAL_NUMBERS, PIECE_FIELDS, normalizePieceCounts, normalizeInspectionBox, normalizeInspectionBoxes } from '../lib/helpers/inspectionBoxHelpers.js';

async function recalculateDetailTotals(detailId) {
  const [rows] = await MysqlClient.execute(
    `SELECT COUNT(*) AS total_boxes,
            SUM(CASE WHEN inspected_pieces IS NOT NULL AND accepted_pieces IS NOT NULL
                      AND rejected_pieces IS NOT NULL AND reworked_pieces IS NOT NULL THEN 1 ELSE 0 END) AS complete_boxes,
            COALESCE(SUM(inspected_pieces), 0) AS inspected_pieces,
            COALESCE(SUM(accepted_pieces), 0) AS accepted_pieces,
            COALESCE(SUM(rejected_pieces), 0) AS rejected_pieces,
            COALESCE(SUM(reworked_pieces), 0) AS reworked_pieces
       FROM inspection_detail_serial_numbers
      WHERE inspection_detail_id = ?`,
    [detailId]
  );
  const totals = rows[0];
  if (Number(totals.total_boxes) === 0 || Number(totals.total_boxes) !== Number(totals.complete_boxes)) return;
  await MysqlClient.execute(
    `UPDATE inspection_details
        SET inspected_pieces = ?, accepted_pieces = ?, rejected_pieces = ?, reworked_pieces = ?
      WHERE id = ?`,
    [totals.inspected_pieces, totals.accepted_pieces, totals.rejected_pieces, totals.reworked_pieces, detailId]
  );
}

// CREATE
export async function createDetalleInspeccion(req, res) {
  let connection;
  try {
    const {
      inspection_report_id,
      lot_number,
      inspector_id: requestedInspectorId,
      hours,
      week,
      inspection_date,
      manufacture_date,
      comments,
      inspected_pieces,
      accepted_pieces,
      rejected_pieces,
      reworked_pieces,
      start_time,
      end_time,
      shift,
      serial_numbers,
      serial_lots
    } = req.body || {};

    const requester = res.locals.requester;
    if (!requester || (!isInspectorOnly(requester.roles) && !isManagerOrAbove(requester.roles))) return res.status(403).json({ success: false, motive: 'Usuario no autorizado.' });
    const inspector_id = isInspectorOnly(requester.roles) ? requester.id : requestedInspectorId;

    if (!Number.isInteger(Number(inspection_report_id)) || Number(inspection_report_id) <= 0 ||
        !Number.isInteger(Number(inspector_id)) || Number(inspector_id) <= 0 ||
        !/^\d+$/.test(String(shift ?? ''))) {
      return res.status(400).json({ success: false, motive: 'Selecciona reporte, inspector y turno.' });
    }

    // Validate FK: Inspection Report
    const [rep] = await MysqlClient.execute('SELECT id FROM inspection_reports WHERE id = ? LIMIT 1', [inspection_report_id]);
    if (rep.length === 0) return res.status(404).json({ success: false, motive: 'Inspection Report not found' });

    // Validate FK: Inspector (User)
    if (inspector_id) {
        const [user] = await MysqlClient.execute('SELECT id FROM users WHERE id = ? LIMIT 1', [inspector_id]);
        if (user.length === 0) return res.status(404).json({ success: false, motive: 'Inspector (User) not found' });
    }

    // Sanitize date/time fields: empty string -> null, never write '0000-00-00'/'00:00:00'
    const safeInspectionDate = sanitizeDateField(inspection_date) ?? null;
    const safeManufactureDate = sanitizeDateField(manufacture_date) ?? null;
    const safeStartTime = sanitizeTimeField(start_time) ?? null;
    const safeEndTime = sanitizeTimeField(end_time) ?? null;
    const validDate = (value) => value && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
    if (!validDate(safeInspectionDate) || !validDate(safeManufactureDate)) {
      return res.status(400).json({ success: false, motive: 'Captura fechas de inspección y manufactura válidas.' });
    }
    if (safeManufactureDate > safeInspectionDate) {
      return res.status(400).json({ success: false, motive: 'Manufactura no puede ser posterior a inspección.' });
    }
    if (![safeStartTime, safeEndTime].every((time) => /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time || '')) || safeEndTime === safeStartTime) {
      return res.status(400).json({ success: false, motive: 'Captura horas válidas; inicio y fin no pueden ser iguales.' });
    }
    const cleanSerials = normalizeInspectionBoxes(serial_lots || serial_numbers, lot_number);
    const totals = cleanSerials.reduce((sum, serial) => {
      for (const field of PIECE_FIELDS) sum[field] += serial[field];
      return sum;
    }, { inspected_pieces: 0, accepted_pieces: 0, rejected_pieces: 0, reworked_pieces: 0 });

    connection = await MysqlClient.getConnection();
    await connection.beginTransaction();
    const [result] = await connection.execute(
      `INSERT INTO inspection_details (
        inspection_report_id, lot_number, inspector_id, hours, week,
        inspection_date, manufacture_date, comments, inspected_pieces,
        accepted_pieces, rejected_pieces, reworked_pieces,
        start_time, end_time, shift
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        inspection_report_id, lot_number || null, inspector_id || null, hours || null, isoWeekFromDate(safeInspectionDate),
        safeInspectionDate, safeManufactureDate, comments || null, totals.inspected_pieces,
        totals.accepted_pieces, totals.rejected_pieces, totals.reworked_pieces,
        safeStartTime, safeEndTime, shift || null
      ]
    );

    // Each serial/lot is one box with its own counts. Insert them together
    // with the detail so create mode needs no save-then-edit round trip.
    const createdSerials = [];
    for (const serial of cleanSerials) {
      const [serialResult] = await connection.execute(
        `INSERT INTO inspection_detail_serial_numbers
          (inspection_detail_id, serial_number, lot_number, inspected_pieces, accepted_pieces, rejected_pieces, reworked_pieces)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [result.insertId, serial.serial_number || null, serial.lot_number, serial.inspected_pieces,
          serial.accepted_pieces, serial.rejected_pieces, serial.reworked_pieces]
      );
      createdSerials.push({ id: serialResult.insertId, ...serial });
    }

    await connection.commit();
    return res.status(201).json({ success: true, id: result.insertId, serial_numbers: createdSerials, motive: 'Inspection detail created' });
  } catch (error) {
    if (connection) await connection.rollback();
    if (error.status === 400) return res.status(400).json({ success: false, motive: error.message });
    console.error('Error creating Inspection Detail:', error);
    return res.status(500).json({ success: false, motive: 'Server Error' });
  } finally {
    connection?.release();
  }
}

// Add one serial number to an existing inspection detail (edit-mode flow -
// mirrors how defects/incidents are added one at a time after creation).
export async function addSerialNumber(req, res) {
  try {
    const { id } = req.params;
    const { serial_number: trimmed, lot_number: trimmedLot, ...counts } = normalizeInspectionBox(req.body);

    const [detailRows] = await MysqlClient.execute(
      'SELECT id FROM inspection_details WHERE id = ? LIMIT 1',
      [id]
    );
    if (detailRows.length === 0) {
      return res.status(404).json({ success: false, motive: 'Inspection detail not found' });
    }

    const [[{ total }]] = await MysqlClient.execute(
      'SELECT COUNT(*) AS total FROM inspection_detail_serial_numbers WHERE inspection_detail_id = ?',
      [id]
    );
    if (total >= MAX_SERIAL_NUMBERS) {
      return res.status(400).json({
        success: false,
        motive: `Se permite un máximo de ${MAX_SERIAL_NUMBERS} números de serie`
      });
    }

    const [dup] = await MysqlClient.execute(
      'SELECT id FROM inspection_detail_serial_numbers WHERE inspection_detail_id = ? AND serial_number = ? LIMIT 1',
      [id, trimmed || null]
    );
    if (dup.length > 0) {
      return res.status(409).json({ success: false, motive: 'Este número de serie ya fue agregado' });
    }

    const [result] = await MysqlClient.execute(
      `INSERT INTO inspection_detail_serial_numbers
        (inspection_detail_id, serial_number, lot_number, inspected_pieces, accepted_pieces, rejected_pieces, reworked_pieces)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, trimmed || null, trimmedLot, ...PIECE_FIELDS.map((field) => counts[field])]
    );
    await recalculateDetailTotals(id);

    return res.status(201).json({ success: true, id: result.insertId, serial_number: trimmed, lot_number: trimmedLot, ...counts });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ success: false, motive: error.message });
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, motive: 'Este número de serie ya fue agregado.' });
    console.error('Error adding serial number:', error);
    return res.status(500).json({ success: false, motive: 'Server Error' });
  }
}

export async function updateSerialNumber(req, res) {
  try {
    const { id, serialId } = req.params;
    const { serial_number: serialNumber, lot_number: lotNumber, ...counts } = normalizeInspectionBox(req.body);
    const [result] = await MysqlClient.execute(
      `UPDATE inspection_detail_serial_numbers
          SET serial_number = ?, lot_number = ?, inspected_pieces = ?, accepted_pieces = ?, rejected_pieces = ?, reworked_pieces = ?
        WHERE id = ? AND inspection_detail_id = ?`,
      [serialNumber || null, lotNumber, ...PIECE_FIELDS.map((field) => counts[field]), serialId, id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, motive: 'Serial number not found' });
    await recalculateDetailTotals(id);
    return res.status(200).json({ success: true, id: Number(serialId), serial_number: serialNumber, lot_number: lotNumber, ...counts });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ success: false, motive: error.message });
    if (error?.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, motive: 'Este número de serie ya fue agregado' });
    console.error('Error updating serial number:', error);
    return res.status(500).json({ success: false, motive: 'Server Error' });
  }
}

// Remove one serial number from an existing inspection detail.
export async function deleteSerialNumber(req, res) {
  try {
    const { id, serialId } = req.params;
    const [result] = await MysqlClient.execute(
      'DELETE FROM inspection_detail_serial_numbers WHERE id = ? AND inspection_detail_id = ?',
      [serialId, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, motive: 'Serial number not found' });
    }
    await recalculateDetailTotals(id);
    return res.status(200).json({ success: true, motive: 'Serial number deleted' });
  } catch (error) {
    console.error('Error deleting serial number:', error);
    return res.status(500).json({ success: false, motive: 'Server Error' });
  }
}

// READ ALL (with optional filter by report_id)
export async function getDetallesInspeccion(req, res) {
  try {
    const { report_id } = req.query;

    const scope = resolveClientScope(req, res);
    if (scope.invalid) {
      return res.status(400).json({ success: false, motive: 'client_id must be a positive integer' });
    }
    if (scope.denyAll) {
      return res.status(200).json({ success: true, data: [] });
    }

    let query = `
      SELECT
        idt.*,
        p.name AS part_name, p.description AS part_description,
        ir.start_date AS report_start_date, ir.problem AS report_problem,
        wi.id AS work_instruction_id,
        wi.description AS work_instruction_description,
        wi.inspection_mode,
        wi.inspection_rate_per_hour,
        s.name AS service_name,
        c.id AS client_id, c.name AS client_name,
        u.name AS inspector_name
      FROM inspection_details idt
      INNER JOIN inspection_reports ir ON ir.id = idt.inspection_report_id
      INNER JOIN work_instructions wi ON wi.id = ir.work_instruction_id
      INNER JOIN parts p ON p.id = wi.part_id
      INNER JOIN services s ON s.id = wi.service_id
      INNER JOIN clients c ON c.id = s.client_id
      LEFT JOIN users u ON u.id = idt.inspector_id
    `;

    const params = [];
    const conditions = [];
    if (report_id) {
      conditions.push('ir.id = ?');
      params.push(report_id);
    }
    appendServiceAccessScope(scope, conditions, params);
    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }

    query += ' ORDER BY idt.inspection_date DESC';

    const [rows] = await MysqlClient.execute(query, params);

    if (rows.length > 0) {
      const detailIds = rows.map((r) => r.id);
      const placeholders = detailIds.map(() => '?').join(',');
      const [serialRows] = await MysqlClient.execute(
        `SELECT inspection_detail_id, id, COALESCE(serial_number, '') AS serial_number, lot_number,
                inspected_pieces, accepted_pieces, rejected_pieces, reworked_pieces
         FROM inspection_detail_serial_numbers
         WHERE inspection_detail_id IN (${placeholders})
         ORDER BY id ASC`,
        detailIds
      );
      const serialsByDetail = new Map();
      for (const s of serialRows) {
        if (!serialsByDetail.has(s.inspection_detail_id)) serialsByDetail.set(s.inspection_detail_id, []);
        serialsByDetail.get(s.inspection_detail_id).push(s);
      }
      for (const row of rows) {
        row.serial_numbers = serialsByDetail.get(row.id) || [];
      }
    }

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('Error getting inspection details:', error);
    return res.status(500).json({ success: false, motive: 'Server Error' });
  }
}

// READ BY ID (extended detail)
export async function getDetalleInspeccionById(req, res) {
  try {
    const { id } = req.params;
    const scope = resolveClientScope(req, res);
    if (scope.invalid) {
      return res.status(400).json({ success: false, motive: 'client_id must be a positive integer' });
    }
    if (scope.denyAll) {
      return res.status(404).json({ success: false, motive: 'Inspection Detail not found' });
    }

    const conditions = ['idt.id = ?'];
    const params = [id];
    appendServiceAccessScope(scope, conditions, params);
    const [rows] = await MysqlClient.execute(`
      SELECT
        idt.*,
        p.name AS part_name, p.description AS part_description,
        ir.start_date AS report_start_date, ir.problem AS report_problem,
        wi.id AS work_instruction_id,
        wi.description AS work_instruction_description,
        wi.inspection_mode,
        wi.inspection_rate_per_hour,
        s.name AS service_name,
        c.id AS client_id, c.name AS client_name,
        u.name AS inspector_name
      FROM inspection_details idt
      INNER JOIN inspection_reports ir ON ir.id = idt.inspection_report_id
      INNER JOIN work_instructions wi ON wi.id = ir.work_instruction_id
      INNER JOIN parts p ON p.id = wi.part_id
      INNER JOIN services s ON s.id = wi.service_id
      INNER JOIN clients c ON c.id = s.client_id
      LEFT JOIN users u ON u.id = idt.inspector_id
      WHERE ${conditions.join(' AND ')} LIMIT 1
    `, params);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, motive: 'Inspection Detail not found' });
    }

    const [serialRows] = await MysqlClient.execute(
      `SELECT id, COALESCE(serial_number, '') AS serial_number, lot_number, inspected_pieces, accepted_pieces, rejected_pieces, reworked_pieces
         FROM inspection_detail_serial_numbers WHERE inspection_detail_id = ? ORDER BY id ASC`,
      [id]
    );

    return res.status(200).json({ success: true, data: { ...rows[0], serial_numbers: serialRows } });
  } catch (error) {
    console.error('Error getting inspection detail by ID:', error);
    return res.status(500).json({ success: false, motive: 'Server Error' });
  }
}

// UPDATE (dynamic)
export async function updateDetalleInspeccion(req, res) {
  try {
    const { id } = req.params;
    const payload = req.body || {};

    // Check existence and get inspection_date
    const [exist] = await MysqlClient.execute(
      'SELECT id, inspector_id, inspection_date, inspected_pieces, accepted_pieces, rejected_pieces, reworked_pieces FROM inspection_details WHERE id = ? LIMIT 1',
      [id]
    );
    if (exist.length === 0) {
      return res.status(404).json({ success: false, motive: 'Inspection Detail not found' });
    }

    const requester = res.locals.requester;
    if (!requester || (!isInspectorOnly(requester.roles) && !isManagerOrAbove(requester.roles))) return res.status(403).json({ success: false, motive: 'Usuario no autorizado.' });
    if (isInspectorOnly(requester.roles) && payload.inspector_id !== undefined && Number(payload.inspector_id) !== Number(exist[0].inspector_id)) {
      return res.status(403).json({ success: false, motive: 'Solo Admin o Manager pueden cambiar el inspector.' });
    }

    if (PIECE_FIELDS.some((field) => Object.prototype.hasOwnProperty.call(payload, field))) {
      Object.assign(payload, normalizePieceCounts({ ...exist[0], ...payload }));
    }

    // Check if editing past inspection - only Manager/Admin allowed
    // inspectionDate is already a plain 'YYYY-MM-DD' string (dateStrings: true),
    // so compare it directly against today's LOCAL date - no UTC/Date conversion.
    const inspectionDate = exist[0].inspection_date;
    if (inspectionDate) {
      const today = todayLocalDateString();
      const inspDateStr = String(inspectionDate).slice(0, 10);

      if (inspDateStr < today) {
        // Past inspection - check user role
        const { uid } = res.locals.firebase_uid;
        const { success, value: user } = await userHelper.getUserDetails(uid);

        if (!success || !isManagerOrAbove(user.roles)) {
          return res.status(403).json({
            success: false,
            motive: 'Solo Managers y Administradores pueden editar inspecciones de días anteriores'
          });
        }
      }
    }

    // If new FKs are sent, validate
    if (payload.inspection_report_id !== undefined) {
      const [rep] = await MysqlClient.execute('SELECT id FROM inspection_reports WHERE id = ? LIMIT 1', [payload.inspection_report_id]);
      if (rep.length === 0) return res.status(404).json({ success: false, motive: 'Inspection Report (new) not found' });
    }
    if (payload.inspector_id !== undefined) {
        const [user] = await MysqlClient.execute('SELECT id FROM users WHERE id = ? LIMIT 1', [payload.inspector_id]);
        if (user.length === 0) return res.status(404).json({ success: false, motive: 'Inspector (User) not found' });
    }

    const fields = [
      'inspection_report_id','lot_number','inspector_id','hours','week',
      'inspection_date','manufacture_date','comments','inspected_pieces',
      'accepted_pieces','rejected_pieces','reworked_pieces',
      'start_time','end_time','shift'
    ];
    const dateFields = new Set(['inspection_date', 'manufacture_date']);
    const timeFields = new Set(['start_time', 'end_time']);
    const sets = [];
    const params = [];
    for (const f of fields) {
      if (Object.prototype.hasOwnProperty.call(payload, f)) {
        let value = payload[f];
        if (dateFields.has(f)) value = sanitizeDateField(value);
        else if (timeFields.has(f)) value = sanitizeTimeField(value);
        sets.push(`${f} = ?`);
        params.push(value);
      }
    }
    if (Object.prototype.hasOwnProperty.call(payload, 'inspection_date')) {
      const week = isoWeekFromDate(payload.inspection_date);
      const existingWeekIndex = sets.indexOf('week = ?');
      if (existingWeekIndex >= 0) params[existingWeekIndex] = week;
      else { sets.push('week = ?'); params.push(week); }
    }
    if (sets.length === 0) {
      return res.status(400).json({ success: false, motive: 'No fields to update' });
    }
    params.push(id);

    const [result] = await MysqlClient.execute(`UPDATE inspection_details SET ${sets.join(', ')} WHERE id = ?`, params);
    if (result.affectedRows === 0) {
      return res.status(500).json({ success: false, motive: 'No record was updated' });
    }
    return res.status(200).json({ success: true, motive: 'Inspection Detail updated' });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ success: false, motive: error.message });
    console.error('Error updating inspection detail:', error);
    return res.status(500).json({ success: false, motive: 'Server Error' });
  }
}

// DELETE (Manager/Admin only)
export async function deleteDetalleInspeccion(req, res) {
  try {
    const { id } = req.params;

    // Check user role - only Manager/Admin can delete
    const { uid } = res.locals.firebase_uid;
    const { success, value: user } = await userHelper.getUserDetails(uid);

    if (!success || !isManagerOrAbove(user.roles)) {
      return res.status(403).json({
        success: false,
        motive: 'Solo Managers y Administradores pueden eliminar detalles de inspección'
      });
    }

    const [exist] = await MysqlClient.execute('SELECT id FROM inspection_details WHERE id = ? LIMIT 1', [id]);
    if (exist.length === 0) {
      return res.status(404).json({ success: false, motive: 'Inspection Detail not found' });
    }
    const [incidents] = await MysqlClient.execute(
      'SELECT COUNT(*) AS total FROM incidents WHERE inspection_detail_id = ?',
      [id]
    );
    if (incidents[0].total > 0) {
      return res.status(409).json({
        success: false,
        motive: `No se puede eliminar este detalle de inspección porque tiene ${incidents[0].total} incidencia(s) asociada(s). Primero elimina las incidencias y después vuelve a intentarlo.`,
      });
    }

    const [result] = await MysqlClient.execute('DELETE FROM inspection_details WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(500).json({ success: false, motive: 'No record was deleted' });
    }
    return res.status(200).json({ success: true, motive: 'Inspection Detail deleted' });
  } catch (error) {
    console.error('Error deleting inspection detail:', error);
    return res.status(500).json({ success: false, motive: 'Server Error' });
  }
}
