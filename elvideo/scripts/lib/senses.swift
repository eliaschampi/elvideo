// elvideo senses: what a Mac hears and sees in a recording, on the device and for free.
// senses words <sound.wav> <language>                         every word with its time and confidence
// senses faces <video> <second,second,...>                    the faces at each time, as fractions of the picture
// senses cutout <folder of frames> <folder for the cutouts>   each frame with everything but the subject removed
// Answers in JSON on standard output. Needs macOS 26 or later.
import AVFoundation
import CoreImage
import Foundation
import Speech
import Vision

struct Failure: Error, CustomStringConvertible {
	let description: String
	init(_ description: String) { self.description = description }
}

func answer(_ value: Any) throws {
	FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: value))
}

func rounded(_ value: Double) -> Double { (value * 1000).rounded() / 1000 }

func words(_ sound: String, _ language: String) async throws {
	guard let locale = await SpeechTranscriber.supportedLocale(equivalentTo: Locale(identifier: language)) else {
		throw Failure("this Mac cannot transcribe \(language)")
	}
	let transcriber = SpeechTranscriber(locale: locale, transcriptionOptions: [], reportingOptions: [], attributeOptions: [.audioTimeRange, .transcriptionConfidence])
	// The system fetches a language once, the first time somebody asks for it.
	if let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) { try await request.downloadAndInstall() }
	let analyzer = SpeechAnalyzer(modules: [transcriber])
	let heard = Task {
		var list: [[Any]] = []
		for try await result in transcriber.results {
			for run in result.text.runs {
				let word = String(result.text[run.range].characters).trimmingCharacters(in: .whitespacesAndNewlines)
				guard let range = run.audioTimeRange, word.contains(where: { $0.isLetter || $0.isNumber }) else { continue }
				list.append([rounded(range.start.seconds), rounded(range.end.seconds), word, rounded(run.transcriptionConfidence ?? 1)])
			}
		}
		return list
	}
	if let end = try await analyzer.analyzeSequence(from: try AVAudioFile(forReading: URL(fileURLWithPath: sound))) {
		try await analyzer.finalizeAndFinish(through: end)
	} else {
		await analyzer.cancelAndFinishNow()
	}
	try answer(try await heard.value)
}

func faces(_ video: String, _ seconds: [Double]) async throws {
	let generator = AVAssetImageGenerator(asset: AVURLAsset(url: URL(fileURLWithPath: video)))
	generator.appliesPreferredTrackTransform = true
	generator.maximumSize = CGSize(width: 960, height: 960)
	generator.requestedTimeToleranceBefore = CMTime(value: 1, timescale: 10)
	generator.requestedTimeToleranceAfter = CMTime(value: 1, timescale: 10)
	var list: [[Any]] = []
	for second in seconds {
		guard let image = try? await generator.image(at: CMTime(seconds: second, preferredTimescale: 600)).image else { continue }
		let found = try await DetectFaceRectanglesRequest().perform(on: image).filter { $0.confidence > 0.5 }
		// Vision measures from the bottom; pages measure from the top.
		list.append([second, found.map { face in
			let box = face.boundingBox.cgRect
			return [box.minX, 1 - box.maxY, box.width, box.height].map { rounded(Double($0)) }
		}])
	}
	try answer(list)
}

func cutout(_ from: String, _ to: String) async throws {
	let names = try FileManager.default.contentsOfDirectory(atPath: from).filter { $0.hasSuffix(".jpg") }.sorted()
	let context = CIContext(options: [.cacheIntermediates: false])
	let color = CGColorSpace(name: CGColorSpace.sRGB)!
	let empty = try await withThrowingTaskGroup(of: Int.self) { group in
		var waiting = names.makeIterator()
		var total = 0
		func next() {
			guard let name = waiting.next() else { return }
			group.addTask {
				let source = CIImage(contentsOf: URL(fileURLWithPath: "\(from)/\(name)"))!
				let target = URL(fileURLWithPath: "\(to)/\(name.dropLast(4)).png")
				let handler = ImageRequestHandler(source)
				let subject = try await handler.perform(GenerateForegroundInstanceMaskRequest())
				let picture = try subject.map { CIImage(cvPixelBuffer: try $0.generateMaskedImage(for: $0.allInstances, imageFrom: handler)) } ?? CIImage(color: .clear).cropped(to: source.extent)
				try context.writePNGRepresentation(of: picture, to: target, format: .RGBA8, colorSpace: color)
				return subject == nil ? 1 : 0
			}
		}
		for _ in 0..<4 { next() }
		var finished = 0
		while let missing = try await group.next() {
			total += missing
			finished += 1
			if finished % 30 == 0 { FileHandle.standardError.write(Data("processed \(finished) frames\n".utf8)) }
			next()
		}
		return total
	}
	try answer(["frames": names.count, "empty": empty])
}

@main struct Senses {
	static func main() async {
		let arguments = Array(CommandLine.arguments.dropFirst())
		do {
			switch (arguments.first, arguments.count) {
			case ("words", 3): try await words(arguments[1], arguments[2])
			case ("faces", 3): try await faces(arguments[1], arguments[2].split(separator: ",").compactMap { Double($0) })
			case ("cutout", 3): try await cutout(arguments[1], arguments[2])
			default: throw Failure("usage: senses words|faces|cutout <input> <argument>")
			}
		} catch {
			FileHandle.standardError.write(Data("senses: \(error)\n".utf8))
			exit(1)
		}
	}
}
