/**
 * PDF Field Mapper — Airtable Interface Extension entry point.
 *
 * Config comes from custom properties (set in the interface's properties panel):
 *   - Templates table  (holds one PDF per record + a "Mapping" long-text field)
 *   - Records table    (the records whose values get drawn onto templates)
 * The PDF attachment field and the mapping (JSON) field are auto-detected on the
 * Templates table, because interface field-pickers can't depend on a
 * runtime-selected table.
 */

import {useCallback, useMemo, useState} from 'react';
import {
  initializeBlock,
  useCustomProperties,
  useRecords,
} from '@airtable/blocks/interface/ui';
import {FieldType} from '@airtable/blocks/interface/models';

import {TemplateEditor} from './TemplateEditor';
import {RecordPreview} from './RecordPreview';
import {Button, Select, useTheme} from './ui';

// Defined at module scope for a stable identity (required by useCustomProperties).
function getCustomProperties(base) {
  const byName = (re) => base.tables.find((t) => re.test(t.name.toLowerCase()));
  return [
    {
      key: 'templatesTable',
      label: 'Templates table',
      type: 'table',
      defaultValue: byName(/template/) || base.tables[0],
    },
    {
      key: 'dataTable',
      label: 'Records table',
      type: 'table',
      defaultValue: byName(/data|agreement|record/) || base.tables[1] || base.tables[0],
    },
  ];
}

function fieldType(f) {
  return f ? f.type || (f.config && f.config.type) : undefined;
}

/** Auto-detect the PDF attachment field and the mapping (long-text) field. */
function detectFields(templatesTable) {
  if (!templatesTable) return {pdfField: null, mappingField: null};
  const pdfField = templatesTable.fields.find((f) => fieldType(f) === FieldType.MULTIPLE_ATTACHMENTS) || null;
  const named = templatesTable.getFieldIfExists('Mapping');
  const isText = (f) => fieldType(f) === FieldType.MULTILINE_TEXT || fieldType(f) === FieldType.SINGLE_LINE_TEXT;
  const mappingField =
    named && isText(named) ? named : templatesTable.fields.find((f) => fieldType(f) === FieldType.MULTILINE_TEXT) || null;
  return {pdfField, mappingField};
}

function App() {
  const t = useTheme();
  const {customPropertyValueByKey, errorState} = useCustomProperties(useCallback(getCustomProperties, []));

  const templatesTable = customPropertyValueByKey && customPropertyValueByKey.templatesTable;
  const dataTable = customPropertyValueByKey && customPropertyValueByKey.dataTable;
  const {pdfField, mappingField} = detectFields(templatesTable);

  const shell = {
    height: '100%',
    width: '100%',
    background: t.bg,
    color: t.text,
    font: '13px ui-sans-serif, system-ui, sans-serif',
    boxSizing: 'border-box',
  };

  if (errorState) {
    return <Setup theme={t}>Couldn’t set up custom properties: {String(errorState.error || errorState)}</Setup>;
  }
  if (!templatesTable || !dataTable) {
    return (
      <Setup theme={t}>
        Open the extension’s <b>properties panel</b> and choose a <b>Templates table</b> and a{' '}
        <b>Records table</b> to get started.
      </Setup>
    );
  }
  if (!pdfField || !mappingField) {
    return (
      <Setup theme={t}>
        The Templates table “{templatesTable.name}” needs an <b>attachment</b> field (for the PDF) and a{' '}
        <b>long-text</b> field named <b>Mapping</b> (for saved layouts).{' '}
        {!pdfField && 'No attachment field found. '}
        {!mappingField && 'No long-text field found.'}
      </Setup>
    );
  }

  return (
    <div style={shell}>
      <MapperUI
        templatesTable={templatesTable}
        dataTable={dataTable}
        pdfField={pdfField}
        mappingField={mappingField}
      />
    </div>
  );
}

function MapperUI({templatesTable, dataTable, pdfField, mappingField}) {
  const t = useTheme();
  const [mode, setMode] = useState('design');
  const [templateId, setTemplateId] = useState('');
  const [dataId, setDataId] = useState('');

  const templateRecords = useRecords(templatesTable);
  const dataRecords = useRecords(dataTable);

  const templateRecord = templateRecords.find((r) => r.id === templateId) || null;
  const dataRecord = dataRecords.find((r) => r.id === dataId) || null;

  const recordOptions = (records, placeholder) =>
    [{value: '', label: placeholder, disabled: true}].concat(
      records.map((r) => ({value: r.id, label: r.name || 'Unnamed record'})),
    );

  return (
    <div style={{display: 'flex', flexDirection: 'column', height: '100%'}}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          padding: 8,
          borderBottom: `1px solid ${t.border}`,
        }}
      >
        <div style={{display: 'flex', gap: 4}}>
          <Button variant={mode === 'design' ? 'primary' : 'secondary'} onClick={() => setMode('design')}>
            Design
          </Button>
          <Button variant={mode === 'preview' ? 'primary' : 'secondary'} onClick={() => setMode('preview')}>
            Preview
          </Button>
        </div>

        <div style={{display: 'flex', alignItems: 'center', gap: 6}}>
          <span style={{fontSize: 12, color: t.subtle}}>Template</span>
          <Select
            ariaLabel="Template"
            value={templateId}
            onChange={setTemplateId}
            options={recordOptions(templateRecords, 'Choose a template…')}
          />
        </div>

        {mode === 'preview' && (
          <div style={{display: 'flex', alignItems: 'center', gap: 6}}>
            <span style={{fontSize: 12, color: t.subtle}}>Record</span>
            <Select
              ariaLabel="Record"
              value={dataId}
              onChange={setDataId}
              options={recordOptions(dataRecords, 'Choose a record…')}
            />
          </div>
        )}
      </div>

      <div style={{flex: '1 1 auto', minHeight: 0}}>
        {!templateRecord ? (
          <Center theme={t}>Pick a template to get started.</Center>
        ) : mode === 'design' ? (
          <TemplateEditor
            templatesTable={templatesTable}
            templateRecord={templateRecord}
            pdfField={pdfField}
            mappingField={mappingField}
            dataTable={dataTable}
          />
        ) : !dataRecord ? (
          <Center theme={t}>Pick a record to preview it on “{templateRecord.name}”.</Center>
        ) : (
          <RecordPreview
            templateRecord={templateRecord}
            dataRecord={dataRecord}
            pdfField={pdfField}
            mappingField={mappingField}
            dataTable={dataTable}
          />
        )}
      </div>
    </div>
  );
}

function Center({theme, children}) {
  return (
    <div style={{display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: theme.subtle}}>
      {children}
    </div>
  );
}

function Setup({theme, children}) {
  return (
    <div style={{height: '100%', width: '100%', background: theme.bg, color: theme.text, boxSizing: 'border-box', padding: 24, font: '13px ui-sans-serif, system-ui, sans-serif'}}>
      <div style={{maxWidth: 520, margin: '40px auto', padding: 24, borderRadius: 12, background: theme.panel, lineHeight: 1.5}}>
        <div style={{fontSize: 18, fontWeight: 600, marginBottom: 8}}>PDF Field Mapper</div>
        <div style={{color: theme.subtle}}>{children}</div>
      </div>
    </div>
  );
}

initializeBlock({interface: () => <App />});
