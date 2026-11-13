function StatCard({ title, value, description, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <div className={`rounded-lg bg-slate-900 p-2 ${color}`}>
          <Icon size={20} />
        </div>
      </div>

      <h3 className="mt-5 text-3xl font-bold text-white">{value}</h3>
      <p className="mt-2 text-xs text-slate-500">{description}</p>
    </div>
  )
}

export default StatCard