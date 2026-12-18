import { useState } from 'react'
import './ReportChart.css'

type Period = { label:string; revenue:number; commissions:number }
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})
const axisMoney=new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1})
const series=[{key:'revenue',name:'Receita confirmada'},{key:'commissions',name:'Comissões'}] as const

export function ReportChart({periods,hasData}:{periods:Period[];hasData:boolean}) {
  const [mode,setMode]=useState<'bars'|'lines'|'circle'>('bars')
  const [picked,setPicked]=useState<string>()
  const selected=periods.find(period=>period.label===picked)??periods.findLast(period=>period.revenue||period.commissions)??periods.at(-1)
  const peak=Math.max(1,...periods.map(period=>Math.max(period.revenue,period.commissions)))
  const unitPower=10**Math.floor(Math.log10(peak/4))
  const step=Math.ceil(peak/4/unitPower)*unitPower
  const maximum=step*4
  const percent=(value:number)=>Math.max(0,Math.min(100,value/maximum*100))
  const center=(index:number)=>(index+.5)*100/Math.max(1,periods.length)

  const total=periods.reduce((sum,period)=>({revenue:sum.revenue+period.revenue,commissions:sum.commissions+period.commissions}),{revenue:0,commissions:0})
  const commissionShare=total.revenue>0?total.commissions/total.revenue:0

  return <section className="panel period-chart" aria-labelledby="period-chart-title">
    <header className="period-chart-header">
      <div><h2 id="period-chart-title">Resultado do período</h2><p>Receita confirmada comparada às comissões.</p></div>
      <div className="period-chart-modes" role="group" aria-label="Tipo de gráfico">
        <button type="button" aria-pressed={mode==='bars'} onClick={()=>setMode('bars')}>Barras</button>
        <button type="button" aria-pressed={mode==='lines'} onClick={()=>setMode('lines')}>Linhas</button>
        <button type="button" aria-pressed={mode==='circle'} onClick={()=>setMode('circle')}>Circular</button>
      </div>
    </header>
    {hasData&&selected?(mode==='circle'?<div className="period-chart-circle-content">
      <div className="period-chart-ring" aria-hidden="true" style={{'--commission-share':Math.min(100,Math.max(0,commissionShare*100))+'%'} as React.CSSProperties}>
        <span><b>{total.revenue>0?commissionShare.toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1}):'—'}</b><small>em comissões</small></span>
      </div>
      <dl><div><dt>Receita confirmada</dt><dd>{money.format(total.revenue)}</dd></div>
        <div><dt><i data-series="commissions"/>Comissões</dt><dd>{money.format(total.commissions)}</dd></div>
        <div><dt><i data-series="revenue"/>Saldo após comissões</dt><dd>{money.format(total.revenue-total.commissions)}</dd></div>
      </dl>
    </div>:<div className="period-chart-content">
      <div className="period-chart-legend">{series.map(item=><span key={item.key}><i data-series={item.key}/>{item.name}</span>)}</div>
      <div className="period-chart-graph">
        <div className="period-chart-scale" aria-hidden="true">{[4,3,2,1,0].map(tick=><span key={tick} style={{top:(4-tick)*25+'%'}}>R$ {axisMoney.format(tick*step)}</span>)}</div>
        <div className="period-chart-plot">
          <div className="period-chart-gridlines" aria-hidden="true"/>
          {mode==='lines'&&<svg className="period-chart-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {series.map(item=><polyline key={item.key} data-series={item.key} points={periods.map((period,index)=>`${center(index)},${100-percent(period[item.key])}`).join(' ')} fill="none" vectorEffect="non-scaling-stroke"/>)}
          </svg>}
          <div className="period-chart-periods" style={{gridTemplateColumns:`repeat(${periods.length}, minmax(0, 1fr))`}}>
            {periods.map(period=><button key={period.label} type="button" className="period-chart-sample" data-mode={mode}
              aria-pressed={period.label===selected.label}
              aria-label={`${period.label}. Receita ${money.format(period.revenue)}, comissões ${money.format(period.commissions)}`}
              onClick={()=>setPicked(period.label)}>
              <span className="period-chart-marks" aria-hidden="true">{series.map(item=><i key={item.key}
                data-series={item.key} style={{'--point':percent(period[item.key])+'%'} as React.CSSProperties}/>)}</span>
              <span className="period-chart-label">{period.label}</span>
            </button>)}
          </div>
        </div>
      </div>
      <div className="period-chart-detail" aria-live="polite">
        <strong>{selected.label}</strong>
        <span>Receita <b>{money.format(selected.revenue)}</b></span>
        <span>Comissões <b>{money.format(selected.commissions)}</b></span>
        <span data-loss={selected.revenue<selected.commissions}>Saldo após comissões <b>{money.format(Math.round((selected.revenue-selected.commissions)*100)/100)}</b></span>
      </div>
    </div>):<p className="period-chart-empty">Nenhuma venda confirmada para os filtros selecionados.</p>}
  </section>
}
