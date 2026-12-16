import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SeatMap } from '../src/components/SeatMap';
import { cloneSeatsFromTemplate } from '../src/utils/seatTemplates';

const seats = cloneSeatsFromTemplate('impact-arena');
const occupied = new Set(['A1-A-03', 'SK-B-03', 'K-A-04']);

function Preview() {
  const [selected, setSelected] = useState(null);
  return (
    <SeatMap
      preview
      templateId="impact-arena"
      seats={seats}
      selectedSeatId={selected}
      onSelectSeat={setSelected}
      occupiedSeatIds={occupied}
    />
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><Preview /></StrictMode>);
