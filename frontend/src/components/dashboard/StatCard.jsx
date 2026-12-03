
function StatCard({ title, value, description, icon: Icon, color }) {
  return (
    <div className="group rounded-xl border border-slate-800 bg-slate-950 p-5 transition duration-200 hover:border-slate-700 hover:bg-slate-900/70">

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-400">
          {title}
        </p>

        <div className={`rounded-xl bg-slate-900 p-3 transition group-hover:scale-105 ${color}`}>
          <Icon size={21} />
        </div>
      </div>

      <div className="mt-5">
        <h3 className="text-3xl font-bold tracking-tight text-white tabular-nums">
          {value}
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          {description}
        </p>
      </div>

    </div>
  );
}

export default StatCard;
