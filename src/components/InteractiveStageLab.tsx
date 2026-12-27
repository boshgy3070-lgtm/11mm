import { useMemo, useState } from 'react';
import { ArrowUp, Cpu, HardDrive, Mail, PenLine, PenOff, RotateCcw, RotateCw } from 'lucide-react';
import type { StageId } from '../types/curriculum';

interface InteractiveStageLabProps {
  stageId: StageId;
}

const HARDWARE_PARTS = [
  {
    id: 'mobo',
    label: 'اللوحة الأم',
    detail: 'المركز الرئيس الذي تتصل به جميع أجزاء الحاسب لتبادل البيانات والطاقة.',
  },
  {
    id: 'cpu',
    label: 'وحدة المعالجة CPU',
    detail: 'عقل الحاسب المسؤول عن تنفيذ الأوامر والعمليات الحسابية والمنطقية.',
  },
  {
    id: 'ram',
    label: 'الذاكرة RAM',
    detail: 'ذاكرة رئيسية مؤقتة تحفظ البيانات أثناء المعالجة وتفرغ عند انقطاع الكهرباء.',
  },
  {
    id: 'hdd',
    label: 'القرص الصلب',
    detail: 'وحدة التخزين الرئيسة الدائمة للملفات والبرامج ونظام التشغيل.',
  },
];

const MAIL_MERGE_STEPS = [
  'تحديد نوع المستند',
  'تحديد مستند البداية',
  'تحديد المستلمين',
  'كتابة الرسالة وإدراج الحقول',
  'معاينة الرسائل',
  'إتمام الدمج',
];

const EXCEL_DEMOS = [
  {
    key: 'COUNT',
    formula: '=COUNT(A1:A5)',
    sample: 'القيم: [12, "سارة", 18, 25, 9]',
    result: '4 خلايا رقمية',
    desc: 'تحسب عدد الخلايا التي تحتوي على أرقام فقط.',
  },
  {
    key: 'TODAY',
    formula: '=TODAY()',
    sample: 'نظام الجهاز الحالي',
    result: new Intl.DateTimeFormat('ar-SA', { year: 'numeric', month: 'numeric', day: 'numeric' }).format(new Date()),
    desc: 'تعرض التاريخ الحالي في ورقة العمل تلقائياً.',
  },
  {
    key: 'NOW',
    formula: '=NOW()',
    sample: 'التاريخ + الوقت',
    result: new Intl.DateTimeFormat('ar-SA', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' }).format(new Date()),
    desc: 'تُرجع الوقت الحالي بالإضافة إلى تاريخ النظام.',
  },
  {
    key: 'CONCAT',
    formula: '=CONCAT("نورة"," ","محمد")',
    sample: 'دمج خليتين نصيتين',
    result: 'نورة محمد',
    desc: 'تدمج خليتين نصيتين أو أكثر في خلية واحدة.',
  },
  {
    key: 'LEN',
    formula: '=LEN("بايثون")',
    sample: 'النص: بايثون',
    result: '6 أحرف',
    desc: 'تحسب عدد الأحرف داخل الخلية النصية.',
  },
];

interface TurtleSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function InteractiveStageLab({ stageId }: InteractiveStageLabProps) {
  const [selectedPart, setSelectedPart] = useState(HARDWARE_PARTS[0].id);
  const [mailStep, setMailStep] = useState(0);
  const [selectedFormula, setSelectedFormula] = useState(EXCEL_DEMOS[0].key);

  // Interactive Turtle mini-canvas state for Unit 4
  const [turtle, setTurtle] = useState({ x: 140, y: 80, angle: 0, penDown: true });
  const [segments, setSegments] = useState<TurtleSegment[]>([]);

  const activePart = useMemo(
    () => HARDWARE_PARTS.find((p) => p.id === selectedPart) ?? HARDWARE_PARTS[0],
    [selectedPart]
  );

  const activeFormula = useMemo(
    () => EXCEL_DEMOS.find((d) => d.key === selectedFormula) ?? EXCEL_DEMOS[0],
    [selectedFormula]
  );

  const handleTurtleForward = () => {
    const step = 30;
    const rad = (turtle.angle * Math.PI) / 180;
    const nx = Math.min(264, Math.max(16, turtle.x + Math.cos(rad) * step));
    const ny = Math.min(144, Math.max(16, turtle.y + Math.sin(rad) * step));
    if (turtle.penDown) {
      setSegments((prev) => [...prev.slice(-24), { x1: turtle.x, y1: turtle.y, x2: nx, y2: ny }]);
    }
    setTurtle((prev) => ({ ...prev, x: nx, y: ny }));
  };

  const handleTurtleRight = () => {
    setTurtle((prev) => ({ ...prev, angle: (prev.angle + 45) % 360 }));
  };

  const handleTurtleReset = () => {
    setTurtle({ x: 140, y: 80, angle: 0, penDown: true });
    setSegments([]);
  };

  if (stageId === 'unit1') {
    return (
      <div className="bg-sky-50/70 border border-sky-200/80 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs font-bold text-sky-900">استكشاف تفاعلي · مكونات الحاسب الداخلية</span>
          <Cpu className="w-4 h-4 text-sky-700 shrink-0" />
        </div>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {HARDWARE_PARTS.map((part) => (
            <button
              key={part.id}
              type="button"
              onClick={() => setSelectedPart(part.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                selectedPart === part.id
                  ? 'bg-sky-700 text-white'
                  : 'bg-white text-slate-700 border border-sky-200 hover:bg-sky-100'
              }`}
            >
              {part.label}
            </button>
          ))}
        </div>
        <div className="flex items-start gap-2.5 text-sm text-slate-700 bg-white rounded-lg p-3 border border-sky-100">
          <HardDrive className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" />
          <p className="leading-relaxed">
            <strong className="text-slate-900">{activePart.label}:</strong> {activePart.detail}
          </p>
        </div>
      </div>
    );
  }

  if (stageId === 'unit2') {
    return (
      <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs font-bold text-indigo-900">استكشاف تفاعلي · خطوات معالج دمج المراسلات (٦ خطوات)</span>
          <Mail className="w-4 h-4 text-indigo-700 shrink-0" />
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mb-3">
          {MAIL_MERGE_STEPS.map((step, idx) => (
            <button
              key={step}
              type="button"
              onClick={() => setMailStep(idx)}
              className={`py-2 px-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                mailStep === idx
                  ? 'bg-indigo-700 text-white'
                  : 'bg-white text-slate-600 border border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
        <div className="bg-white rounded-lg p-3 border border-indigo-100 text-sm text-slate-700 flex items-center justify-between gap-3">
          <span>
            <strong className="text-indigo-900">الخطوة {mailStep + 1}:</strong> {MAIL_MERGE_STEPS[mailStep]}
          </span>
          <span className="text-xs text-slate-500 tabular-nums shrink-0">{mailStep + 1} / 6</span>
        </div>
      </div>
    );
  }

  if (stageId === 'unit3') {
    return (
      <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs font-bold text-emerald-900">مختبر الدوال · جرّبي دوال إكسل المتقدمة</span>
          <span dir="ltr" className="font-mono text-xs text-emerald-700 font-semibold">fx</span>
        </div>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {EXCEL_DEMOS.map((demo) => (
            <button
              key={demo.key}
              type="button"
              dir="ltr"
              onClick={() => setSelectedFormula(demo.key)}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors cursor-pointer ${
                selectedFormula === demo.key
                  ? 'bg-emerald-700 text-white'
                  : 'bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              {demo.key}()
            </button>
          ))}
        </div>
        <div className="bg-white rounded-lg p-3 border border-emerald-100 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <code dir="ltr" className="font-mono text-xs bg-slate-100 text-slate-800 px-2 py-1 rounded">
              {activeFormula.formula}
            </code>
            <span className="text-sm font-bold text-emerald-800 tabular-nums">
              النتيجة: {activeFormula.result}
            </span>
          </div>
          <p className="text-xs text-slate-600">{activeFormula.desc} ({activeFormula.sample})</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-teal-50/70 border border-teal-200/80 rounded-xl p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-bold text-teal-900">مختبر السلحفاة التفاعلي (Turtle) · حرّكي السلحفاة</span>
        <span dir="ltr" className="font-mono text-xs text-teal-700 tabular-nums">
          ({Math.round(turtle.x - 140)}, {Math.round(80 - turtle.y)})
        </span>
      </div>
      <div className="flex flex-col sm:flex-row gap-3 items-stretch">
        <div className="bg-white border border-teal-200 rounded-lg overflow-hidden shrink-0 sm:w-[280px] h-[156px]">
          <svg viewBox="0 0 280 160" className="w-full h-full">
            <defs>
              <pattern id="turtleGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="0.7" />
              </pattern>
            </defs>
            <rect width="280" height="160" fill="url(#turtleGrid)" />
            <line x1="140" y1="0" x2="140" y2="160" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="0" y1="80" x2="280" y2="80" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="3 3" />
            {segments.map((seg, i) => (
              <line
                key={i}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke="#0F766E"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            ))}
            <g transform={`translate(${turtle.x}, ${turtle.y}) rotate(${turtle.angle})`}>
              <polygon points="10,0 -7,-6 -4,0 -7,6" fill={turtle.penDown ? '#0284C7' : '#94A3B8'} />
              <circle cx="0" cy="0" r="3" fill="#FFFFFF" />
            </g>
          </svg>
        </div>
        <div className="flex flex-col justify-between gap-2 flex-1">
          <p className="text-xs text-slate-600 leading-relaxed">
            جرّبي الأوامر البرمجية مباشرة لفهم حركة السلحفاة على المحورين <span dir="ltr" className="font-mono">(x, y)</span>:
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleTurtleForward}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-teal-700 text-white text-xs font-mono hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span dir="ltr">forward()</span>
            </button>
            <button
              type="button"
              onClick={handleTurtleRight}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-white border border-teal-200 text-teal-800 text-xs font-mono hover:bg-teal-100 transition-colors cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span dir="ltr">right(45)</span>
            </button>
            <button
              type="button"
              onClick={() => setTurtle((prev) => ({ ...prev, penDown: !prev.penDown }))}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-white border border-teal-200 text-slate-700 text-xs font-mono hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {turtle.penDown ? <PenOff className="w-3.5 h-3.5" /> : <PenLine className="w-3.5 h-3.5" />}
              <span dir="ltr">{turtle.penDown ? 'penup()' : 'pendown()'}</span>
            </button>
            <button
              type="button"
              onClick={handleTurtleReset}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-mono hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span dir="ltr">reset()</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
