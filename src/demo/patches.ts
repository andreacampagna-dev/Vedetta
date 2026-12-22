// The Windows Update history of the demo PC, as patches.ps1 prints it.
// The PC is invented, the updates are real: numbers, builds and dates of the
// Windows 11 25H2 cumulative updates come from Microsoft's release notes.
//
//   KB5121003  11 August 2026     build 26200.9168
//   KB5124008  8 September 2026   build 26200.9445
//   KB5127648  13 October 2026    build 26200.9711  <- the build of the demo PC
//   KB5132061  10 November 2026   build 26200.9974  (here it fails to install)
//
// KB2267602 is Microsoft Defender's security intelligence, KB890830 the
// Malicious Software Removal Tool. The NVIDIA driver matches the inventory
// (581.57 is 32.0.15.8157 in Windows' numbering). The error code of the failed
// November update is one that users reported for it.

const SECURITY = { id: '0FA1201D-4330-4FA8-8AE9-B877473B6441', name: 'Security Updates', type: 'UpdateClassification' }
const DEFINITIONS = { id: 'E0789628-CE08-4437-BE74-2495B842F43B', name: 'Definition Updates', type: 'UpdateClassification' }
const ROLLUPS = { id: '28BC880E-0592-4CBF-8F95-C79B17911D5F', name: 'Update Rollups', type: 'UpdateClassification' }
const DRIVERS = { id: 'EBFC1FC5-71A4-4F7B-9ACA-3B9A503104A0', name: 'Drivers', type: 'UpdateClassification' }

// OperationResultCode: 2 succeeded, 4 failed
const installed = (title: string, date: string, category: object) => ({
  title,
  date,
  operation: 1,
  result: 2,
  hresult: 0,
  categories: [category]
})

// 0x800F0993 as the signed number COM returns
const FAILED_0x800F0993 = -2146498157

const definitions = (days: string[]) =>
  days.map(day => installed('Security Intelligence Update for Microsoft Defender Antivirus - KB2267602', `${day}T07:12:00.0000000Z`, DEFINITIONS))

const entries = [
  ...definitions(['2026-12-21', '2026-12-20', '2026-12-19', '2026-12-18', '2026-12-17', '2026-12-16', '2026-12-15', '2026-12-12', '2026-12-10']),
  {
    title: '2026-11 Security Update (KB5132061) (26200.9974)',
    date: '2026-11-12T18:40:00.0000000Z',
    operation: 1,
    result: 4,
    hresult: FAILED_0x800F0993,
    categories: [SECURITY]
  },
  {
    title: '2026-11 Security Update (KB5132061) (26200.9974)',
    date: '2026-11-11T19:05:00.0000000Z',
    operation: 1,
    result: 4,
    hresult: FAILED_0x800F0993,
    categories: [SECURITY]
  },
  installed('Windows Malicious Software Removal Tool x64 (KB890830)', '2026-11-11T18:52:00.0000000Z', ROLLUPS),
  ...definitions(['2026-11-05', '2026-10-29']),
  installed('2026-10 Security Update (KB5127648) (26200.9711)', '2026-10-14T19:20:00.0000000Z', SECURITY),
  installed('Windows Malicious Software Removal Tool x64 (KB890830)', '2026-10-14T19:02:00.0000000Z', ROLLUPS),
  installed('NVIDIA - Display - 32.0.15.8157', '2026-09-30T08:31:00.0000000Z', DRIVERS),
  installed('2026-09 Security Update (KB5124008) (26200.9445)', '2026-09-09T18:47:00.0000000Z', SECURITY),
  installed('Windows Malicious Software Removal Tool x64 (KB890830)', '2026-09-09T18:30:00.0000000Z', ROLLUPS),
  installed('2026-08 Security Update (KB5121003) (26200.9168)', '2026-08-12T19:11:00.0000000Z', SECURITY),
  installed('Windows Malicious Software Removal Tool x64 (KB890830)', '2026-08-12T18:55:00.0000000Z', ROLLUPS)
]

export const DEMO_PATCHES = { status: 'ok', source: 'wua', total: entries.length, message: null, entries }
