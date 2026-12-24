-- Optional starting rows, safe to run twice. Only answers NoKlu has already confirmed are published.
-- The cities come from the website brief and are unconfirmed, so they are drafts: check each one, add its date and
-- what happens there, then publish it. Milestones and rewards are left out because nobody has supplied any.

insert into public.stops (position, city, lat, lon) values
  (10, 'Jammu', 32.73, 74.87),
  (20, 'Dharamshala', 32.22, 76.32),
  (30, 'Amritsar', 31.63, 74.87),
  (40, 'Delhi', 28.61, 77.21),
  (50, 'Jaipur', 26.91, 75.79),
  (60, 'Kota', 25.18, 75.84),
  (70, 'Ahmedabad', 23.02, 72.57),
  (80, 'Vadodara', 22.31, 73.18),
  (90, 'Mumbai', 19.08, 72.88),
  (100, 'Pune', 18.52, 73.86),
  (110, 'Goa', 15.49, 73.83),
  (120, 'Bangalore', 12.97, 77.59),
  (130, 'Pondicherry', 11.94, 79.81),
  (140, 'Kochi', 9.93, 76.27),
  (150, 'Thiruvananthapuram', 8.52, 76.94),
  (160, 'Kanyakumari', 8.09, 77.54)
on conflict do nothing;

insert into public.faqs (position, question, answer, published) values
  (10, 'What is the Bharat Yatra?', 'One pink auto driving from Jammu to Kanyakumari with NoKlu jelly on board. It leaves on 2 January and plans 16 cities in 27 days.', true),
  (20, 'What are the three jellies?', 'Pulp Fiction is the Hydration Jelly, Electric Currant is the Energy Jelly and Cheeky Lychee is the Vitamin Jelly. Each pouch is 150 ml, with zero added sugar.', true),
  (30, 'Can I track the auto live?', 'No. The crew updates the city by hand, a little late, so nobody chases them down the highway.', true),
  (40, 'Who can send a dare?', null, false),
  (50, 'How do I order, and how can I pay?', null, false),
  (60, 'When will my jelly arrive, and what does delivery cost?', null, false),
  (70, 'Can I cancel or return an order?', null, false),
  (80, 'What is in the jelly?', null, false),
  (90, 'How do I reach NoKlu?', null, false)
on conflict do nothing;
