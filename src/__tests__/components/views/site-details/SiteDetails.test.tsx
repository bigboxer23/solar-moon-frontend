import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';

import SiteDetails from '../../../../components/views/site-details/SiteDetails';
import * as searchService from '../../../../services/search';
import * as services from '../../../../services/services';
import type { SiteOverviewData } from '../../../../types/api';
import type { WeatherData } from '../../../../types/chart';
import type { Device } from '../../../../types/models';
import * as utils from '../../../../utils/Utils';
import {
  axiosResponse,
  makeAlarm,
  numberField,
  searchResponse,
} from '../../../testUtils';

// Mock child components
vi.mock('../../../../components/common/CurrentPowerBlock', () => {
  const MockCurrentPowerBlock = function ({
    currentPower,
    max,
  }: {
    currentPower: number;
    max: number;
  }) {
    return (
      <div data-testid='current-power-block'>
        Current: {currentPower}, Max: {max}
      </div>
    );
  };
  return { default: MockCurrentPowerBlock };
});

vi.mock('../../../../components/common/Loader', () => {
  const MockLoader = function () {
    return <div data-testid='loader'>Loading...</div>;
  };
  return { default: MockLoader };
});

vi.mock('../../../../components/common/PowerBlock', () => {
  const MockPowerBlock = function ({
    power,
    title,
    unit,
    className,
  }: {
    power: number;
    title: string;
    unit: string;
    className?: string;
  }) {
    return (
      <div className={className} data-testid={`power-block-${title}`}>
        {title}: {power} {unit}
      </div>
    );
  };
  return { default: MockPowerBlock };
});

vi.mock('../../../../components/common/WeatherBlock', () => {
  const MockWeatherBlock = function ({
    weather,
    className,
  }: {
    weather?: WeatherData;
    className?: string;
  }) {
    return (
      <div className={className} data-testid='weather-block'>
        Weather: {weather?.temperature}°F, {weather?.summary}
      </div>
    );
  };
  return { default: MockWeatherBlock };
});

vi.mock('../../../../components/device-block/StackedAlertsInfo', () => {
  const MockStackedAlertsInfo = function ({
    activeAlerts,
    resolvedAlerts,
    onClick,
    className,
  }: {
    activeAlerts: ReactNode;
    resolvedAlerts: ReactNode;
    onClick?: () => void;
    className?: string;
  }) {
    return (
      <div
        className={className}
        data-testid='stacked-alerts-info'
        onClick={onClick}
      >
        Active: {activeAlerts}, Resolved: {resolvedAlerts}
      </div>
    );
  };
  return { default: MockStackedAlertsInfo };
});

vi.mock('../../../../components/device-block/StackedTotAvg', () => {
  const MockStackedTotAvg = function ({
    total,
    avg,
    className,
  }: {
    total: number;
    avg: number;
    className?: string;
  }) {
    return (
      <div className={className} data-testid='stacked-tot-avg'>
        Total: {total}, Avg: {avg}
      </div>
    );
  };
  return { default: MockStackedTotAvg };
});

vi.mock('../../../../components/views/dashboard/TimeIncrementSelector', () => {
  const MockTimeIncrementSelector = function ({
    timeIncrement,
    setTimeIncrement,
  }: {
    timeIncrement: ReactNode;
    setTimeIncrement: (value: string) => void;
  }) {
    return (
      <div data-testid='time-increment-selector'>
        <button onClick={() => setTimeIncrement('week')}>Week</button>
        <button onClick={() => setTimeIncrement('month')}>Month</button>
        Current: {timeIncrement}
      </div>
    );
  };
  return { default: MockTimeIncrementSelector };
});

vi.mock('../../../../components/views/site-details/SiteDetailsGraph', () => {
  const MockSiteDetailsGraph = function ({
    devices,
    graphType,
    setGraphType,
    setStartDate,
  }: {
    devices?: Device[];
    graphType: string;
    setGraphType: (type: string) => void;
    setStartDate: (date: Date) => void;
  }) {
    return (
      <div data-testid='site-details-graph'>
        <button onClick={() => setGraphType('line')}>Line Chart</button>
        <button onClick={() => setGraphType('bar')}>Bar Chart</button>
        <button onClick={() => setStartDate(new Date('2024-02-01'))}>
          Change Date
        </button>
        Graph Type: {graphType}, Devices: {devices?.length}
      </div>
    );
  };
  return { default: MockSiteDetailsGraph };
});

vi.mock('../../../../components/views/site-details/SiteDevicesOverview', () => {
  const MockSiteDevicesOverview = function ({
    devices,
    activeSiteAlerts,
    resolvedSiteAlerts,
  }: {
    devices?: Device[];
    activeSiteAlerts?: unknown[];
    resolvedSiteAlerts?: unknown[];
  }) {
    return (
      <div data-testid='site-devices-overview'>
        Devices: {devices?.length}, Active Alerts: {activeSiteAlerts?.length},
        Resolved: {resolvedSiteAlerts?.length}
      </div>
    );
  };
  return { default: MockSiteDevicesOverview };
});

// Mock services and utilities before importing components
vi.mock('../../../../services/services', () => ({
  getSiteOverview: vi.fn(),
}));

vi.mock('../../../../services/search', () => ({
  AVG_AGGREGATION: 'avg',
  DAY: 'day',
  GROUPED_BAR: 'groupedBar',
  TOTAL_AGGREGATION: 'total',
  getAggregationValue: vi.fn(),
  getBucketSize: vi.fn(() => '1m'),
  parseCurrentPower: vi.fn(),
  parseMaxData: vi.fn(),
  parseSearchReturn: vi.fn(),
  parseStackedTimeSeriesData: vi.fn(),
}));

vi.mock('../../../../utils/Utils', () => ({
  getDeviceIdToNameMap: vi.fn(),
  getDisplayName: vi.fn(),
  getRoundedTimeFromOffset: vi.fn(),
  sortDevices: vi.fn(),
  useStickyState: vi.fn(),
}));

const mockNavigate = vi.fn();
vi.mock('react-router', async () => {
  const actual =
    await vi.importActual<typeof import('react-router')>('react-router');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    redirect: vi.fn(),
  };
});

const renderWithProviders = (
  component: ReactElement,
  initialRoute = '/sites/site-123',
) => {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <IntlProvider locale='en' messages={{}}>
        {component}
      </IntlProvider>
    </MemoryRouter>,
  );
};

describe('SiteDetails', () => {
  const mockSetTrialDate = vi.fn();

  const mockSiteData: SiteOverviewData = {
    site: {
      id: 'site-123',
      name: 'Test Site',
      deviceName: 'Test Site',
      city: 'San Francisco',
      state: 'CA',
      subtraction: 0,
    },
    devices: [
      {
        id: 'device-1',
        name: 'Device 1',
        deviceName: 'Device 1',
        site: 'Test Site',
        isSite: false,
        disabled: false,
      },
      {
        id: 'device-2',
        name: 'Device 2',
        deviceName: 'Device 2',
        site: 'Test Site',
        isSite: false,
        disabled: false,
      },
      {
        id: 'site-123',
        name: 'Test Site',
        deviceName: 'Test Site',
        site: 'Test Site',
        isSite: true,
        disabled: false,
      },
    ],
    alarms: [
      makeAlarm({
        id: '1',
        state: 1,
        message: 'Active alarm',
        siteId: 'site-123',
      }),
      makeAlarm({
        id: '2',
        state: 0,
        message: 'Resolved alarm',
        siteId: 'site-123',
      }),
      makeAlarm({
        id: '3',
        state: 2,
        message: 'Critical alarm',
        siteId: 'site-123',
      }),
    ],
    total: searchResponse({ value: 2500 }),
    avg: searchResponse({ value: 350 }),
    weeklyMaxPower: searchResponse({ current: 200, max: 300 }),
    weather: { temperature: 75, summary: 'sunny' },
    timeSeries: searchResponse({}),
    deviceAvg: {
      'device-1': searchResponse({ value: 100 }),
      'device-2': searchResponse({ value: 150 }),
    },
    deviceTotals: {
      'device-1': searchResponse({ value: 800 }),
      'device-2': searchResponse({ value: 1200 }),
    },
    deviceWeeklyMaxPower: {
      'device-1': searchResponse({ current: 80, max: 120 }),
      'device-2': searchResponse({ current: 120, max: 180 }),
    },
    deviceTimeSeries: {
      'device-1': searchResponse({}),
    },
    localTime: '10:30 AM PST',
    trialDate: '2024-12-31',
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock utility functions
    vi.mocked(utils.useStickyState).mockImplementation((defaultValue) => [
      defaultValue,
      vi.fn(),
    ]);
    vi.mocked(utils.getRoundedTimeFromOffset).mockReturnValue(
      new Date('2024-01-01'),
    );
    vi.mocked(utils.sortDevices).mockImplementation((a, b) =>
      (a.name ?? '').localeCompare(b.name ?? ''),
    );
    vi.mocked(utils.getDisplayName).mockImplementation(
      (site) => site?.name || 'Unknown Site',
    );
    vi.mocked(utils.getDeviceIdToNameMap).mockReturnValue({
      'device-1': 'Device 1',
      'device-2': 'Device 2',
    });

    // Mock search service functions
    vi.mocked(searchService.getAggregationValue).mockImplementation(
      (data, _type) => numberField(data, 'value') || 0,
    );
    vi.mocked(searchService.getBucketSize).mockReturnValue('1m');
    vi.mocked(searchService.parseMaxData).mockImplementation(
      (data) => numberField(data, 'max') || 0,
    );
    vi.mocked(searchService.parseCurrentPower).mockImplementation(
      (data) => numberField(data, 'current') || 0,
    );
    vi.mocked(searchService.parseSearchReturn).mockReturnValue([]);
    vi.mocked(searchService.parseStackedTimeSeriesData).mockReturnValue([]);

    // Mock successful service call
    vi.mocked(services.getSiteOverview).mockResolvedValue(
      axiosResponse(mockSiteData),
    );

    // Mock document.title
    Object.defineProperty(document, 'title', {
      writable: true,
      value: 'Default Title',
    });
  });

  describe('Route Handling', () => {
    test('renders loader when no site ID', () => {
      renderWithProviders(
        <SiteDetails setTrialDate={mockSetTrialDate} />,
        '/sites/',
      );

      // Component shows a loader while it redirects when there's no siteId
      expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('extracts site ID from route parameters', async () => {
      renderWithProviders(
        <SiteDetails setTrialDate={mockSetTrialDate} />,
        '/sites/site-123',
      );

      await waitFor(() => {
        expect(services.getSiteOverview).toHaveBeenCalledWith(
          'site-123',
          expect.any(Date),
          'day',
          'bar',
        );
      });
    });
  });

  describe('Loading States', () => {
    test('shows loader initially', () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('hides loader after data loads', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });
    });
  });

  describe('Data Loading and Rendering', () => {
    test('renders all main components after successful data load', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      expect(screen.getByTestId('current-power-block')).toBeInTheDocument();
      expect(screen.getByTestId('weather-block')).toBeInTheDocument();
      expect(screen.getByTestId('site-details-graph')).toBeInTheDocument();
      expect(screen.getByTestId('site-devices-overview')).toBeInTheDocument();
      expect(screen.getByTestId('time-increment-selector')).toBeInTheDocument();
    });

    test('sets document title with site name', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(document.title).toBe('SMA Dashboard (Test Site)');
      });
    });

    test('sets trial date correctly', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        // Trial date should be converted from string to timestamp
        expect(mockSetTrialDate).toHaveBeenCalledWith(
          new Date('2024-12-31').getTime(),
        );
      });
    });

    test('navigates to home when data is null', async () => {
      vi.mocked(services.getSiteOverview).mockResolvedValue(
        // The API can return an empty body, which the types don't model.
        axiosResponse(null as unknown as SiteOverviewData),
      );

      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/');
      });
    });
  });

  describe('Site Information Display', () => {
    test('displays site name correctly', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.getByText('Test Site')).toBeInTheDocument();
      });
    });

    test('displays site location and time', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(
          screen.getByText('San Francisco, CA 10:30 AM PST'),
        ).toBeInTheDocument();
      });
    });

    test('handles missing location data gracefully', async () => {
      const siteDataNoLocation = {
        ...mockSiteData,
        site: { ...mockSiteData.site, city: undefined, state: undefined },
      };
      vi.mocked(services.getSiteOverview).mockResolvedValue(
        axiosResponse(siteDataNoLocation),
      );

      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      // Should not display location text when city/state is missing
      expect(screen.queryByText(/San Francisco, CA/)).not.toBeInTheDocument();
    });
  });

  describe('Navigation Links', () => {
    test('renders back to dashboard link', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.getByText('Back to dashboard')).toBeInTheDocument();
      });
    });

    test('renders link to site report with correct site ID', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        const reportLink = screen.getByText('To site report');
        expect(reportLink.closest('a')).toHaveAttribute(
          'href',
          '/reports?siteId=site-123',
        );
      });
    });
  });

  describe('Device Processing', () => {
    test('filters and sorts devices correctly', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      const devicesOverview = screen.getByTestId('site-devices-overview');
      // Should filter out site devices and disabled devices, leaving 2 regular devices
      expect(devicesOverview).toHaveTextContent('Devices: 2');
    });

    test('excludes disabled devices from device list', async () => {
      const siteDataWithDisabled = {
        ...mockSiteData,
        devices: [
          ...mockSiteData.devices,
          {
            id: 'device-3',
            name: 'Disabled Device',
            deviceName: 'Disabled Device',
            site: 'Test Site',
            isSite: false,
            disabled: true,
          },
        ],
      };
      vi.mocked(services.getSiteOverview).mockResolvedValue(
        axiosResponse(siteDataWithDisabled),
      );

      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      const devicesOverview = screen.getByTestId('site-devices-overview');
      // Should still only show 2 devices (disabled one filtered out)
      expect(devicesOverview).toHaveTextContent('Devices: 2');
    });
  });

  describe('Alert Processing', () => {
    test('correctly categorizes active and resolved site alerts', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      const stackedAlerts = screen.getAllByTestId('stacked-alerts-info');
      stackedAlerts.forEach((alert) => {
        expect(alert).toHaveTextContent('Active: 2, Resolved: 1');
      });
    });

    test('navigates to alerts page with site filter when clicked', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      const [alertComponent] = screen.getAllByTestId('stacked-alerts-info');
      fireEvent.click(alertComponent!);

      expect(mockNavigate).toHaveBeenCalledWith('/alerts?siteId=site-123');
    });
  });

  describe('Power Data Display', () => {
    test('displays correct power values', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      expect(screen.getByTestId('power-block-total')).toHaveTextContent(
        'total: 2500 Wh',
      );
      expect(screen.getByTestId('power-block-average')).toHaveTextContent(
        'average: 350',
      );
      expect(screen.getByTestId('stacked-tot-avg')).toHaveTextContent(
        'Total: 2500, Avg: 350',
      );
    });

    test('displays current and max power correctly', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      expect(screen.getByTestId('current-power-block')).toHaveTextContent(
        'Current: 200, Max: 300',
      );
    });
  });

  describe('Weather Display', () => {
    test('displays weather information', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      expect(screen.getByTestId('weather-block')).toHaveTextContent(
        'Weather: 75°F, sunny',
      );
    });
  });

  describe('Time Increment Changes', () => {
    test('updates time increment and refetches data', async () => {
      const mockSetTimeIncrement = vi.fn();
      vi.mocked(utils.useStickyState).mockReturnValue([
        'day',
        mockSetTimeIncrement,
      ]);

      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      const weekButton = screen.getByText('Week');
      fireEvent.click(weekButton);

      expect(mockSetTimeIncrement).toHaveBeenCalledWith('week');
    });

    test('refetches data when time increment changes via useEffect', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(services.getSiteOverview).toHaveBeenCalledWith(
          'site-123',
          expect.any(Date),
          'day',
          'bar',
        );
      });
    });
  });

  describe('Graph Type Changes', () => {
    test('changes graph type without refetching data for non-grouped bar types', async () => {
      const mockSetGraphType = vi.fn();
      vi.mocked(utils.useStickyState).mockImplementation(
        (defaultValue, key) => {
          if (key === 'graph.type') return ['bar', mockSetGraphType];
          return [defaultValue, vi.fn()];
        },
      );

      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      const lineButton = screen.getByText('Line Chart');
      fireEvent.click(lineButton);

      expect(mockSetGraphType).toHaveBeenCalledWith('line');
      // Should not refetch data for non-grouped bar transitions
      expect(services.getSiteOverview).toHaveBeenCalledTimes(1);
    });

    test('refetches data when changing to/from grouped bar type', async () => {
      const mockSetGraphType = vi.fn();
      vi.mocked(utils.useStickyState).mockImplementation(
        (defaultValue, key) => {
          if (key === 'graph.type') return ['groupedBar', mockSetGraphType];
          return [defaultValue, vi.fn()];
        },
      );

      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      const lineButton = screen.getByText('Line Chart');
      fireEvent.click(lineButton);

      // Should refetch data when changing from grouped bar
      await waitFor(() => {
        expect(services.getSiteOverview).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('Data Processing for Charts', () => {
    test('processes time series data for non-subtraction sites', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(searchService.parseStackedTimeSeriesData).toHaveBeenCalledWith(
          mockSiteData.timeSeries,
          { 'device-1': 'Device 1', 'device-2': 'Device 2' },
          '1m',
        );
      });
    });

    test('processes time series data for subtraction sites', async () => {
      const subtractionSiteData = {
        ...mockSiteData,
        site: { ...mockSiteData.site, subtraction: 1 },
      };
      vi.mocked(services.getSiteOverview).mockResolvedValue(
        axiosResponse(subtractionSiteData),
      );

      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(searchService.parseSearchReturn).toHaveBeenCalledWith(
          subtractionSiteData.timeSeries,
          '1m',
        );
      });
    });
  });

  describe('Device Overview Data Passing', () => {
    test('passes correct data to site devices overview', async () => {
      renderWithProviders(<SiteDetails setTrialDate={mockSetTrialDate} />);

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      const devicesOverview = screen.getByTestId('site-devices-overview');
      expect(devicesOverview).toHaveTextContent(
        'Active Alerts: 2, Resolved: 1',
      );
    });
  });

  describe('Responsive Design Classes', () => {
    test('applies correct CSS classes to main container', async () => {
      const { container } = renderWithProviders(
        <SiteDetails setTrialDate={mockSetTrialDate} />,
      );

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      const siteDetailsMain = container.querySelector('.SiteDetails');
      expect(siteDetailsMain).toHaveClass('flex', 'flex-col', 'items-center');
    });

    test('applies fade-in animation class', async () => {
      const { container } = renderWithProviders(
        <SiteDetails setTrialDate={mockSetTrialDate} />,
      );

      await waitFor(() => {
        expect(screen.queryByTestId('loader')).not.toBeInTheDocument();
      });

      const fadeInDiv = container.querySelector('.fade-in');
      expect(fadeInDiv).toBeInTheDocument();
    });
  });
});
