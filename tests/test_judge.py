"""Run the same Clang and Foundation cases as the app on a Mac."""
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'Sources'))
from judge import run, QUESTIONS


class Exercises(unittest.TestCase):
    def test_solutions(self):
        count = 0
        for question in QUESTIONS[:-1]:
            with self.subTest(question=question['title']):
                response = run(dict(id=question['id'], code=question['solution'], all=True))
                self.assertIn('results', response, response)
                for result in response['results']:
                    self.assertTrue(result['ok'], result)
                    count += 1
        self.assertEqual(count, 30)

    def test_wrong_order(self):
        response = run(dict(id=1, code='NSLog(@"A"); NSLog(@"%@",input); NSLog(@"C");', input='B'))
        self.assertFalse(response['results'][0]['ok'])

    def test_syntax_error(self):
        response = run(dict(id=1, code='NSLog(@"B")', input='B'))
        self.assertIn('answer.m:1:', response['compileError'])

    def test_foreground_calculation(self):
        response = run(dict(id=2, code='SlowSquare(n);', input='5'))
        self.assertIn('主线程', response['results'][0]['problem'])

    def test_missing_resume(self):
        response = run(dict(id=4, code=QUESTIONS[3]['starter'], case=0))
        self.assertIn('resume', response['results'][0]['problem'])

    def test_custom(self):
        response = run(dict(id=9, code='NSLog(@"%@", input);', input='测试'))
        self.assertTrue(response['results'][0]['ok'])
        logs = [e['value'] for e in response['results'][0]['events'] if e['kind']=='log']
        self.assertEqual(logs, ['测试'])


if __name__ == '__main__':
    unittest.main(verbosity=2)
