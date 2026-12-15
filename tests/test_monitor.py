import json
import tempfile
import unittest
from pathlib import Path

from app import create_app
from monitor import Monitor, DEFAULT, TOPICS, level, percent

HEADERS = {'X-Smart-Trash':'1'}


class SensorTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name)/'test.db'
        self.m = Monitor(self.path)
        self.api = create_app(self.m, {'host':'127.0.0.1','port':1883}).test_client()

    def tearDown(self):
        self.m.db.close()
        self.tmp.cleanup()

    def test_distance(self):
        for i,cm in enumerate([13.4,18.5]):
            self.m.ingest(TOPICS[i], json.dumps({'distance_cm':cm}))
        self.assertEqual([b['pct'] for b in self.api.get('/data').json['bins']], [66,46])
        self.assertEqual(percent(DEFAULT,1,400),0)
        self.assertEqual(percent(DEFAULT,2,2),100)
        self.assertIn(b'13.4,66',self.api.get('/history').data)
        self.assertEqual(self.api.get('/history?minutes=65').status_code,400)

    def test_alarms(self):
        self.assertEqual(level(DEFAULT,40),'warn')
        self.assertEqual(level(DEFAULT,80),'full')
        self.assertEqual(level(DEFAULT,78,'full'),'full')
        self.assertEqual(level(DEFAULT,76,'full'),'warn')
        self.assertEqual(level(DEFAULT,36,'warn'),'ok')

    def test_timeout_and_recovery(self):
        timestamp = self.m.start
        self.m.ingest(TOPICS[0],b'{"distance_cm":10}',timestamp)
        self.m.tick(timestamp+14.99)
        self.assertEqual(self.m.bins[0]['state'],'full')
        self.m.tick(timestamp+15)
        self.assertEqual(self.m.bins[0]['state'],'off')
        self.assertIsNone(self.m.snapshot(600)['bins'][0]['pct'])
        self.m.ingest(TOPICS[0],b'{"distance_cm":29}')
        self.assertEqual(self.m.bins[0]['state'],'ok')

    def test_bad_sensor(self):
        for payload in ['{}','[]','x','{"distance_cm":true}','{"distance_cm":NaN}',
                        '{"distance_cm":401}','{"distance_cm":1}','{"distance_cm":"15"}']:
            self.assertFalse(self.m.ingest(TOPICS[0],payload))
        self.assertFalse(self.m.ingest('trash/bin3/distance','{"distance_cm":12}'))
        self.assertEqual(self.m.bins[0]['count'],0)
        self.assertEqual(self.m.rejected,9)

    def test_edit(self):
        self.m.ingest(TOPICS[0],b'{"distance_cm":12.5}')
        for invalid in [dict(DEFAULT,empty1=5),dict(DEFAULT,warn=90),dict(DEFAULT,full2=0)]:
            self.assertEqual(self.api.post('/config',json=invalid,headers=HEADERS).status_code,400)
        cfg = dict(DEFAULT,empty1=35,full=72)
        self.assertEqual(self.api.post('/config',json=cfg,headers=HEADERS).status_code,200)
        b = self.api.get('/data').json['bins'][0]
        self.assertEqual((b['pct'],b['state'],b['points'][0][1]),(75,'full',75))
        other = Monitor(self.path)
        self.assertEqual(other.cfg,cfg)
        self.assertEqual(other.bins[0]['state'],'wait')
        self.assertTrue(other.bins[0]['rows'])
        other.db.close()
        self.assertEqual(self.api.post('/reset',json={'confirm':True}).status_code,403)
        self.assertEqual(self.api.post('/reset',json={},headers=HEADERS).status_code,400)
        self.assertEqual(self.api.post('/reset',json={'confirm':True},headers=HEADERS).status_code,200)
        data = self.api.get('/data').json
        self.assertEqual([data['events'],data['bins'][0]['points']],[[],[]])
        self.assertEqual(data['cfg'],cfg)

    def test_separate_modes(self):
        self.assertEqual(self.api.post('/simulate',json=[8,25],headers=HEADERS).status_code,404)
        sim = Monitor(':memory:',True)
        api = create_app(sim,{}).test_client()
        self.assertEqual(api.post('/simulate',json=[8,25],headers=HEADERS).status_code,200)
        self.assertEqual([b['pct'] for b in api.get('/data').json['bins']],[88,20])
        self.assertEqual(self.m.bins[0]['count'],0)
        self.assertIn(b'Model 3D',api.get('/').data)
        with api.get('/static/3d/index.html') as scene:
            self.assertEqual(scene.status_code,200)
            self.assertEqual(scene.headers['X-Frame-Options'],'SAMEORIGIN')
        sim.db.close()
