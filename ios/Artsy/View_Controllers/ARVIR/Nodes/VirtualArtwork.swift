import Foundation
import SceneKit
import ARKit

class VirtualArtwork: SCNNode {

    // A soft contact shadow sitting on the wall behind the work, so it reads as attached.
    private static let shadowScale: CGFloat = 1.2
    private static let shadowOpacity: CGFloat = 0.5
    // Drop the shadow slightly down the wall (+Z) so it reads as cast by overhead light.
    private static let shadowDrop: CGFloat = 0.005

    // Visible canvas edges: neutral off-white, matte PBR so they shade in the same light as the
    // face. Deliberately a neutral "invented" edge rather than guessing (and misrepresenting) the
    // work's real edge color.
    private static let edgeColor = UIColor(white: 0.9, alpha: 1.0)
    private static let edgeRoughness: CGFloat = 0.9

    init(config: ARAugmentedRealityConfig) {
        super.init()
        self.geometry = VirtualArtwork.box(withConfig: config)
        if config.improvedLighting {
            addShadow(config: config)
        }
    }

    private func addShadow(config: ARAugmentedRealityConfig) {
        let artworkWidth = VirtualArtwork.convertInchesToMeters(config.size.width)
        let artworkHeight = VirtualArtwork.convertInchesToMeters(config.size.height)
        let depth = VirtualArtwork.convertInchesToMeters(config.depth)

        let plane = SCNPlane(width: artworkWidth * VirtualArtwork.shadowScale,
                             height: artworkHeight * VirtualArtwork.shadowScale)
        let material = SCNMaterial()
        material.diffuse.contents = UIImage(named: "ARVIRShadow")
        material.lightingModel = .constant
        material.isDoubleSided = true
        plane.firstMaterial = material

        // The work's image face is local +Y (out of the wall). Lay the plane flat against the wall
        // and nudge it just past the work's back face so the feathered edge reads as a cast shadow.
        let shadowNode = SCNNode(geometry: plane)
        shadowNode.eulerAngles = SCNVector3(-Float.pi / 2, 0, 0)
        shadowNode.position = SCNVector3(0, -Float(depth / 2) - 0.002, Float(VirtualArtwork.shadowDrop))
        shadowNode.opacity = VirtualArtwork.shadowOpacity
        shadowNode.name = "Artwork Shadow"
        addChildNode(shadowNode)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    /// The raycast query used when placing this object.
    var raycastQuery: ARRaycastQuery?

    /// The associated tracked raycast used to place this object.
    var raycast: ARTrackedRaycast?

    /// The most recent raycast result used for determining the initial location
    /// of the object after placement.
    var mostRecentInitialPlacementResult: ARRaycastResult?


    /// Stops tracking the object's position and orientation.
    func stopTrackedRaycast() {
        raycast?.stopTracking()
        raycast = nil
    }

    static func box(withConfig config: ARAugmentedRealityConfig) -> SCNBox {

        let widthMeters = convertInchesToMeters(config.size.width)

        let heightMeters = convertInchesToMeters(config.size.height)

        let lengthMeters = convertInchesToMeters(config.depth)

        let edgeMaterial = SCNMaterial()
        edgeMaterial.diffuse.contents = edgeColor
        edgeMaterial.locksAmbientWithDiffuse = true
        edgeMaterial.lightingModel = .physicallyBased
        edgeMaterial.metalness.contents = 0.0
        edgeMaterial.roughness.contents = edgeRoughness

        // Back face sits flush against the wall and is never seen; leave it black.
        let blackMaterial = coloredMaterial(withColor: .black)

        // Front
        let imageMaterial = SCNMaterial()
        imageMaterial.diffuse.contents = config.image
        // A wall work is usually viewed at an angle; without anisotropic filtering SceneKit
        // blurs oblique surfaces via mipmapping. Trilinear + max anisotropy keeps it crisp.
        // Applied for everyone, independent of the improvedLighting flag.
        imageMaterial.diffuse.maxAnisotropy = 16
        imageMaterial.diffuse.mipFilter = .linear
        imageMaterial.diffuse.magnificationFilter = .linear
        imageMaterial.diffuse.minificationFilter = .linear
        imageMaterial.locksAmbientWithDiffuse = true
        imageMaterial.lightingModel = .physicallyBased
        if config.improvedLighting {
            // Matte, nonmetallic response to the environment/fill light.
            imageMaterial.metalness.contents = 0.0
            imageMaterial.roughness.contents = 0.9
        }
        /**
         A bit confusing but SCNBox assumes an orientation similar to a box on the ground and for our placement code we want an orientation similar to an artwork placed on a wall, therefore we switch length and height
         **/
        // Improved experience uses light canvas edges; the original used plain black sides.
        let sideMaterial = config.improvedLighting ? edgeMaterial : blackMaterial
        let box = SCNBox(width: widthMeters, height: lengthMeters, length: heightMeters, chamferRadius: 0.0);
        box.materials =  [sideMaterial, sideMaterial, sideMaterial, sideMaterial, imageMaterial, blackMaterial]
        box.name = "Artwork"
        return box
    }

    static func coloredMaterial(withColor color: UIColor) -> SCNMaterial {
        let material = SCNMaterial()
        material.diffuse.contents = color
        material.locksAmbientWithDiffuse = true
        return material
    }

    static func convertInchesToMeters(_ value: Double) -> CGFloat {
        let valueInches = NSMeasurement(doubleValue: value, unit: UnitLength.inches)
        let valueMeters : CGFloat = valueInches.converting(to: UnitLength.meters).value
        return valueMeters
    }
}
