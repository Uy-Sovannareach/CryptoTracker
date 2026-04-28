import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_URL =
  'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=20&page=1&sparkline=false&price_change_percentage=24h'

const CHART_HEIGHT = 240
const CHART_WIDTH = 860

function App() {
  const [coins, setCoins] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')
  const [selectedCoinId, setSelectedCoinId] = useState('')
  const [chartPoints, setChartPoints] = useState([])
  const [chartLoading, setChartLoading] = useState(false)
  const [chartError, setChartError] = useState('')
  const [chartUpdated, setChartUpdated] = useState('')

  const fetchCoins = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(API_URL)

      if (!response.ok) {
        throw new Error('Could not fetch data from CoinGecko.')
      }

      const data = await response.json()
      setCoins(data)
      setLastUpdated(new Date().toLocaleTimeString())
    } catch {
      setError('Failed to load market data. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCoins()
  }, [])

  useEffect(() => {
    if (!coins.length) {
      return
    }

    const exists = coins.some((coin) => coin.id === selectedCoinId)

    if (!exists) {
      setSelectedCoinId(coins[0].id)
    }
  }, [coins, selectedCoinId])

  const filteredCoins = useMemo(() => {
    const keyword = search.trim().toLowerCase()

    if (!keyword) {
      return coins
    }

    return coins.filter(
      (coin) =>
        coin.name.toLowerCase().includes(keyword) ||
        coin.symbol.toLowerCase().includes(keyword),
    )
  }, [coins, search])

  const formatMoney = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: value < 1 ? 6 : 2,
    }).format(value)
  }

  const formatLargeNumber = (value) => {
    return new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: 2,
    }).format(value)
  }

  const fetchChart = async (coinId) => {
    if (!coinId) {
      return
    }

    setChartLoading(true)
    setChartError('')

    try {
      const response = await fetch(
        `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=1`,
      )

      if (!response.ok) {
        throw new Error('Could not fetch coin chart.')
      }

      const data = await response.json()
      const points = (data.prices ?? []).slice(-120)
      setChartPoints(points)
      setChartUpdated(new Date().toLocaleTimeString())
    } catch {
      setChartError('Failed to load chart data.')
    } finally {
      setChartLoading(false)
    }
  }

  useEffect(() => {
    if (!selectedCoinId) {
      return
    }

    fetchChart(selectedCoinId)

    const timer = setInterval(() => {
      fetchChart(selectedCoinId)
    }, 30000)

    return () => clearInterval(timer)
  }, [selectedCoinId])

  const selectedCoin = coins.find((coin) => coin.id === selectedCoinId)

  const chartLine = useMemo(() => {
    if (!chartPoints.length) {
      return ''
    }

    const values = chartPoints.map((point) => point[1])
    const min = Math.min(...values)
    const max = Math.max(...values)
    const range = max - min || 1

    return chartPoints
      .map((point, index) => {
        const x = (index / (chartPoints.length - 1 || 1)) * CHART_WIDTH
        const y = CHART_HEIGHT - ((point[1] - min) / range) * CHART_HEIGHT
        return `${x},${y}`
      })
      .join(' ')
  }, [chartPoints])

  const chartStats = useMemo(() => {
    if (!chartPoints.length) {
      return null
    }

    const values = chartPoints.map((point) => point[1])
    const low = Math.min(...values)
    const high = Math.max(...values)
    const current = values[values.length - 1]

    return { low, high, current }
  }, [chartPoints])

  return (
    <main className="app-shell">
      <div className="content-card">
        <header className="header">
          <h1>Crypto Tracker</h1>
          <p>Live top 20 coins from CoinGecko API</p>
        </header>

        <section className="toolbar">
          <label htmlFor="search" className="search-label">
            Search
          </label>
          <input
            id="search"
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Bitcoin, ETH, SOL..."
          />
          <button type="button" onClick={fetchCoins} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </section>

        {error ? <p className="status error">{error}</p> : null}
        {!error && loading ? <p className="status">Loading market data...</p> : null}

        {!loading && !error ? (
          <>
            <p className="meta">
              Showing {filteredCoins.length} of {coins.length} coins
              {lastUpdated ? ` | Updated ${lastUpdated}` : ''}
            </p>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Coin</th>
                    <th>Price</th>
                    <th>24h</th>
                    <th>Market Cap</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCoins.map((coin) => {
                    const change = coin.price_change_percentage_24h ?? 0
                    const isActive = selectedCoinId === coin.id

                    return (
                      <tr
                        key={coin.id}
                        className={isActive ? 'active-row' : ''}
                        onClick={() => setSelectedCoinId(coin.id)}
                      >
                        <td>
                          <div className="coin-cell">
                            <img src={coin.image} alt={coin.name} loading="lazy" />
                            <span>{coin.name}</span>
                            <small>{coin.symbol.toUpperCase()}</small>
                          </div>
                        </td>
                        <td>{formatMoney(coin.current_price)}</td>
                        <td className={change >= 0 ? 'up' : 'down'}>
                          {change >= 0 ? '+' : ''}
                          {change.toFixed(2)}%
                        </td>
                        <td>{formatLargeNumber(coin.market_cap)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {filteredCoins.length === 0 ? (
              <p className="status">No coins match your search.</p>
            ) : null}

            <section className="chart-card">
              <h2>
                {selectedCoin ? `${selectedCoin.name} 24h Live Chart` : 'Live Chart'}
              </h2>

              {chartError ? <p className="status error">{chartError}</p> : null}
              {!chartError && chartLoading ? (
                <p className="status">Loading chart data...</p>
              ) : null}

              {!chartLoading && !chartError && chartPoints.length > 0 ? (
                <>
                  <div className="svg-wrap">
                    <svg
                      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
                      role="img"
                      aria-label="Price chart"
                    >
                      <polyline points={chartLine} className="chart-line" />
                    </svg>
                  </div>

                  {chartStats ? (
                    <p className="chart-meta">
                      Current: {formatMoney(chartStats.current)} | Low: {formatMoney(chartStats.low)}
                      {' | '}High: {formatMoney(chartStats.high)}
                      {chartUpdated ? ` | Updated ${chartUpdated}` : ''}
                    </p>
                  ) : null}
                </>
              ) : null}
            </section>
          </>
        ) : null}
      </div>
    </main>
  )
}

export default App
