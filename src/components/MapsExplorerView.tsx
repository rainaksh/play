/// <reference types="google.maps" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  Star,
} from 'lucide-react';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const DEFAULT_CENTER = { lat: 28.6139, lng: 77.209 }; // New Delhi

interface DiscoveredPlace {
  id: string;
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
  rating?: number | null;
  googleMapsURI?: string | null;
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('429') ||
    text.includes('Quota')
  );
}

interface PlaceMarkerProps {
  place: DiscoveredPlace;
  isSelected: boolean;
  onSelect: (place: DiscoveredPlace) => void;
}

const PlaceMarker: React.FC<PlaceMarkerProps> = ({ place, isSelected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.name}
        onClick={() => onSelect(place)}
      >
        <Pin
          background={isSelected ? '#059669' : '#0f172a'}
          borderColor={isSelected ? '#ecfdf5' : '#34d399'}
          glyphColor="#ffffff"
          scale={isSelected ? 1.25 : 1}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => onSelect(place)}>
          <div className="p-1 max-w-[220px] space-y-1 text-xs text-slate-800">
            <div className="font-bold text-slate-900">{place.name}</div>
            <div className="text-[11px] text-slate-600">{place.address}</div>
            {place.rating && (
              <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                <span>{place.rating}</span>
              </div>
            )}
            {place.googleMapsURI && (
              <a
                href={place.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline pt-1"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface MapWorkspaceProps {
  center: google.maps.LatLngLiteral;
  onCenterChange: (c: google.maps.LatLngLiteral) => void;
  places: DiscoveredPlace[];
  setPlaces: React.Dispatch<React.SetStateAction<DiscoveredPlace[]>>;
  selectedPlace: DiscoveredPlace | null;
  setSelectedPlace: React.Dispatch<React.SetStateAction<DiscoveredPlace | null>>;
}

const MapWorkspaceInner: React.FC<MapWorkspaceProps> = ({
  center,
  onCenterChange,
  places,
  setPlaces,
  selectedPlace,
  setSelectedPlace,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const [queryText, setQueryText] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  useEffect(() => {
    if (!placesLib || !queryText.trim()) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: queryText,
          sessionToken: sessionTokenRef.current,
        });
        if (!cancelled) {
          setSuggestions(res.suggestions || []);
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [placesLib, queryText]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      setIsSearching(true);
      setStatusMessage(null);
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'googleMapsURI'],
        });
        sessionTokenRef.current = null;
        setSuggestions([]);
        setQueryText(place.displayName || '');

        if (place.location) {
          const coords = {
            lat: place.location.lat(),
            lng: place.location.lng(),
          };
          const record: DiscoveredPlace = {
            id: place.id || `place_${Date.now()}`,
            name: place.displayName || 'Selected Location',
            address: place.formattedAddress || 'Verified Google Maps Location',
            location: coords,
            rating: place.rating,
            googleMapsURI: place.googleMapsURI,
          };
          setPlaces((prev) => [record, ...prev.filter((p) => p.id !== record.id)].slice(0, 12));
          setSelectedPlace(record);
          onCenterChange(coords);
          map?.panTo(coords);
          map?.setZoom(14);
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        } else {
          setStatusMessage('Could not load details for the selected place.');
        }
      } finally {
        setIsSearching(false);
      }
    },
    [placesLib, map, onCenterChange, setPlaces, setSelectedPlace]
  );

  const handleSearchNearby = async (categoryQuery: string) => {
    if (!placesLib) return;
    setIsSearching(true);
    setStatusMessage(null);
    try {
      const res = await placesLib.Place.searchByText({
        textQuery: categoryQuery,
        locationBias: center,
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'googleMapsURI'],
        maxResultCount: 8,
      });

      const found: DiscoveredPlace[] = (res.places || [])
        .filter((p) => p.location)
        .map((p, idx) => ({
          id: p.id || `pl_${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : idx}`,
          name: p.displayName || 'Place',
          address: p.formattedAddress || '',
          location: { lat: p.location!.lat(), lng: p.location!.lng() },
          rating: p.rating,
          googleMapsURI: p.googleMapsURI,
        }));

      setPlaces(found);
      if (found.length > 0) {
        setSelectedPlace(found[0]);
        map?.panTo(found[0].location);
        map?.setZoom(13);
      } else {
        setStatusMessage('No matching places found in this area.');
      }
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      } else {
        setStatusMessage('Search unavailable right now. Please try again.');
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setStatusMessage('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        onCenterChange(coords);
        map?.panTo(coords);
        map?.setZoom(14);
        setStatusMessage('Centered on your current GPS location.');
      },
      () => {
        setStatusMessage('Location permission denied. Using current map viewport.');
      }
    );
  };

  return (
    <div className="space-y-4">
      {/* Search & Quick Discovery Controls */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search city, coworking hub, bank branch, or address..."
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />

          {suggestions.length > 0 && (
            <ul className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-30 max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {suggestions.map((s, idx) => (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => handleSelectSuggestion(s)}
                    className="w-full text-left px-4 py-2.5 text-xs hover:bg-emerald-50 dark:hover:bg-emerald-950/50 flex items-center gap-2 text-slate-700 dark:text-slate-200"
                  >
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">{s.placePrediction?.text.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUseMyLocation}
            className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>Use My Location</span>
          </button>
          <button
            type="button"
            onClick={() => handleSearchNearby('coworking space')}
            disabled={isSearching}
            className="iois-btn bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
          >
            Nearby Coworking
          </button>
          <button
            type="button"
            onClick={() => handleSearchNearby('bank ATM')}
            disabled={isSearching}
            className="iois-btn bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200"
          >
            Nearby Banks
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2">
          {statusMessage}
        </div>
      )}

      {/* Map + Results Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 h-[340px] sm:h-[420px] w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-xs">
          <GoogleMap
            defaultCenter={center}
            defaultZoom={12}
            mapId="DEMO_MAP_ID"
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            {places.map((p) => (
              <PlaceMarker
                key={p.id}
                place={p}
                isSelected={selectedPlace?.id === p.id}
                onSelect={setSelectedPlace}
              />
            ))}
          </GoogleMap>
        </div>

        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 flex flex-col h-[340px] sm:h-[420px]">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Discovered Places ({places.length})</span>
            </h4>
            {isSearching && (
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">Searching...</span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-700/70 pr-1 mt-2">
            {places.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-4 text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <Navigation className="w-7 h-7 text-slate-300 dark:text-slate-600" />
                <p>
                  Search any address above or select Nearby Coworking / Nearby Banks to pin real Google Maps places.
                </p>
              </div>
            ) : (
              places.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlace(p);
                    map?.panTo(p.location);
                    map?.setZoom(15);
                  }}
                  className={`w-full text-left py-3 px-2.5 rounded-xl transition-colors ${
                    selectedPlace?.id === p.id
                      ? 'bg-emerald-50 dark:bg-emerald-950/60'
                      : 'hover:bg-white dark:hover:bg-slate-900/60'
                  }`}
                >
                  <div className="font-bold text-xs text-slate-900 dark:text-white truncate">{p.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{p.address}</div>
                  {p.rating && (
                    <div className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      <span>{p.rating}</span>
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const MapsExplorerView: React.FC = () => {
  const [center, setCenter] = useState<google.maps.LatLngLiteral>(DEFAULT_CENTER);
  const [places, setPlaces] = useState<DiscoveredPlace[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<DiscoveredPlace | null>(null);

  return (
    <div className="space-y-5 overflow-x-hidden">
      <div className="iois-hero-bar">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              Global Hub &amp; Location Explorer
            </h2>
            <p className="text-xs text-slate-300 mt-0.5 break-words">
              Find coworking spaces, local payout partner banks, or verify regional addresses with Google Maps Platform.
            </p>
          </div>
        </div>
      </div>

      <div className="iois-card p-4 sm:p-6 space-y-4">
        {!MAPS_API_KEY ? (
          <div className="p-5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
            Google Maps API key (`VITE_GOOGLE_MAPS_API_KEY`) is not currently injected in the environment. Ensure Maps setup is active and reload.
          </div>
        ) : (
          <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN" libraries={['places', 'marker']}>
            <MapWorkspaceInner
              center={center}
              onCenterChange={setCenter}
              places={places}
              setPlaces={setPlaces}
              selectedPlace={selectedPlace}
              setSelectedPlace={setSelectedPlace}
            />
          </APIProvider>
        )}
      </div>
    </div>
  );
};
